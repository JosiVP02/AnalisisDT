"""
analysis.py — Motor de análisis para el dashboard SGICE
Funciones: KPIs, forecast, anomalías, recomendaciones, tendencias,
           comparativa por módulo, eficiencia, historial diario.
"""

import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from database import obtener_tabla, engine, ejecutar_query
import logging

log = logging.getLogger(__name__)


# ─────────────────────────────────────────────────────────────────────────────
# HELPERS INTERNOS
# ─────────────────────────────────────────────────────────────────────────────

def _limpiar_nombres(df: pd.DataFrame, col: str) -> pd.DataFrame:
    """Elimina filas donde la columna indicada es nula o vacía."""
    return df[df[col].notna() & (df[col].astype(str).str.strip() != "")]

def _cargar_movimientos() -> pd.DataFrame:
    df = obtener_tabla("movimientos")
    df["fecha"]    = pd.to_datetime(df["fecha"])
    df["dia"]      = df["fecha"].dt.date
    df["semana"]   = df["fecha"].dt.isocalendar().week.astype(int)
    df["mes"]      = df["fecha"].dt.to_period("M").astype(str)
    df["cantidad"] = pd.to_numeric(df["cantidad"], errors="coerce").fillna(0).abs()
    df = _limpiar_nombres(df, "producto")
    return df

def _cargar_stock() -> pd.DataFrame:
    alimentos = obtener_tabla("alimentos")
    limpieza  = obtener_tabla("limpieza")
    alimentos["modulo"] = "alimentos"
    limpieza["modulo"]  = "limpieza"
    df = pd.concat([alimentos, limpieza], ignore_index=True)
    df = _limpiar_nombres(df, "nombre")
    return df

def _nivel_riesgo(dias: float) -> str:
    if dias <= 3:  return "CRITICO"
    if dias <= 7:  return "ALTO"
    if dias <= 15: return "MEDIO"
    return "BAJO"

def _prioridad_compra(riesgo: str) -> str:
    return {"CRITICO": "URGENTE", "ALTO": "ALTA", "MEDIO": "MEDIA"}.get(riesgo, "BAJA")


# ─────────────────────────────────────────────────────────────────────────────
# 1. KPIs EJECUTIVOS
# ─────────────────────────────────────────────────────────────────────────────

def obtener_kpis() -> dict:
    alimentos = _limpiar_nombres(obtener_tabla("alimentos"), "nombre")
    limpieza  = _limpiar_nombres(obtener_tabla("limpieza"),  "nombre")
    mov       = _cargar_movimientos()

    total_productos    = len(alimentos) + len(limpieza)
    total_movimientos  = len(mov)
    productos_criticos = int((alimentos["cantidad"] <= 5).sum() + (limpieza["cantidad"] <= 5).sum())
    productos_agotados = int((alimentos["cantidad"] == 0).sum() + (limpieza["cantidad"] == 0).sum())

    salidas        = mov[mov["tipo"] == "Salida"]
    entradas       = mov[mov["tipo"] == "Entrada"]
    consumo_total  = int(salidas["cantidad"].sum())
    entradas_total = int(entradas["cantidad"].sum())

    hoy           = mov["fecha"].max()
    ult_7         = salidas[salidas["fecha"] >= hoy - timedelta(days=7)]["cantidad"].sum()
    prev_7        = salidas[(salidas["fecha"] >= hoy - timedelta(days=14)) &
                            (salidas["fecha"] <  hoy - timedelta(days=7))]["cantidad"].sum()
    tendencia_pct = round(((ult_7 - prev_7) / (prev_7 + 1)) * 100, 1)

    top          = salidas.groupby("producto")["cantidad"].sum().sort_values(ascending=False)
    top_producto = top.index[0] if not top.empty else "N/A"

    riesgo = "CRITICO" if productos_criticos >= 15 else \
             "ALTO"    if productos_criticos >= 8  else \
             "MEDIO"   if productos_criticos >= 4  else "BAJO"

    return {
        "total_productos":    int(total_productos),
        "total_movimientos":  int(total_movimientos),
        "productos_criticos": productos_criticos,
        "productos_agotados": productos_agotados,
        "consumo_total":      consumo_total,
        "entradas_total":     entradas_total,
        "top_producto":       top_producto,
        "riesgo_operacional": riesgo,
        "tendencia_7d_pct":   tendencia_pct,
        "consumo_ult_7d":     int(ult_7),
    }


# ─────────────────────────────────────────────────────────────────────────────
# 2. TOP CONSUMIDOS
# ─────────────────────────────────────────────────────────────────────────────

def top_consumidos(limite: int = 10) -> list[dict]:
    query = """
        SELECT producto, modulo,
               SUM(ABS(cantidad)) AS consumo
        FROM   movimientos
        WHERE  tipo = 'Salida'
          AND  producto IS NOT NULL
          AND  TRIM(producto) != ''
        GROUP  BY producto, modulo
        ORDER  BY consumo DESC
        LIMIT  :limite
    """
    df = ejecutar_query(query, {"limite": limite})
    return df.to_dict(orient="records")


# ─────────────────────────────────────────────────────────────────────────────
# 3. CONSUMO DIARIO (historial)
# ─────────────────────────────────────────────────────────────────────────────

def consumo_por_dia() -> list[dict]:
    mov     = _cargar_movimientos()
    salidas = mov[mov["tipo"] == "Salida"]
    resultado = (
        salidas.groupby("dia")["cantidad"]
        .sum().reset_index()
        .rename(columns={"cantidad": "consumo"})
    )
    resultado["dia"] = resultado["dia"].astype(str)
    return resultado.to_dict(orient="records")


# ─────────────────────────────────────────────────────────────────────────────
# 4. CONSUMO POR SEMANA
# ─────────────────────────────────────────────────────────────────────────────

def consumo_semanal() -> list[dict]:
    mov     = _cargar_movimientos()
    salidas = mov[mov["tipo"] == "Salida"]
    resultado = (
        salidas.groupby(["mes", "semana"])["cantidad"]
        .sum().reset_index()
        .rename(columns={"cantidad": "consumo"})
        .sort_values(["mes", "semana"])
    )
    resultado["label"] = resultado["mes"] + " S" + resultado["semana"].astype(str)
    return resultado[["label", "consumo"]].to_dict(orient="records")


# ─────────────────────────────────────────────────────────────────────────────
# 5. COMPARATIVA POR MÓDULO
# ─────────────────────────────────────────────────────────────────────────────

def comparativa_modulos() -> list[dict]:
    mov      = _cargar_movimientos()
    salidas  = mov[mov["tipo"] == "Salida"]
    entradas = mov[mov["tipo"] == "Entrada"]

    consumo   = salidas.groupby("modulo")["cantidad"].sum().rename("consumo")
    repuesto  = entradas.groupby("modulo")["cantidad"].sum().rename("entradas")
    productos = salidas.groupby("modulo")["producto"].nunique().rename("productos_activos")

    df = pd.concat([consumo, repuesto, productos], axis=1).fillna(0).reset_index()
    df["rotacion"] = (df["consumo"] / (df["entradas"] + 1)).round(2)
    return df.to_dict(orient="records")


# ─────────────────────────────────────────────────────────────────────────────
# 6. ANÁLISIS POR PRODUCTO
# ─────────────────────────────────────────────────────────────────────────────

def analisis_productos() -> list[dict]:
    mov     = _cargar_movimientos()
    salidas = mov[mov["tipo"] == "Salida"]

    resultado = (
        salidas.groupby(["modulo", "producto"])
        .agg(
            consumo_total    =("cantidad", "sum"),
            consumo_promedio =("cantidad", "mean"),
            dias_activo      =("dia",      "nunique"),
            ultima_salida    =("fecha",    "max"),
        )
        .reset_index()
    )
    resultado["consumo_promedio"] = resultado["consumo_promedio"].round(2)
    resultado["ultima_salida"]    = resultado["ultima_salida"].dt.strftime("%Y-%m-%d")

    hoy = mov["fecha"].max()
    resultado["dias_sin_movimiento"] = (
        (hoy - pd.to_datetime(resultado["ultima_salida"])).dt.days
    )
    return resultado.sort_values("consumo_total", ascending=False).to_dict(orient="records")


# ─────────────────────────────────────────────────────────────────────────────
# 7. PREDICCIÓN DE AGOTAMIENTO
# ─────────────────────────────────────────────────────────────────────────────

def prediccion_agotamiento() -> list[dict]:
    mov      = _cargar_movimientos()
    stock_df = _cargar_stock()

    salidas = mov[mov["tipo"] == "Salida"]
    consumo = (
        salidas.groupby(["modulo", "producto"])["cantidad"]
        .mean().reset_index()
        .rename(columns={"cantidad": "consumo_promedio_diario"})
    )

    resultado = pd.merge(
        stock_df, consumo,
        left_on=["modulo", "nombre"],
        right_on=["modulo", "producto"],
        how="left"
    ).drop(columns=["producto"])

    resultado["consumo_promedio_diario"] = resultado["consumo_promedio_diario"].fillna(0)

    resultado["dias_restantes"] = resultado.apply(
        lambda r: round(r["cantidad"] / r["consumo_promedio_diario"], 1)
        if r["consumo_promedio_diario"] > 0 else 999,
        axis=1,
    )
    resultado["riesgo"] = resultado["dias_restantes"].apply(_nivel_riesgo)
    resultado["fecha_agotamiento"] = resultado["dias_restantes"].apply(
        lambda d: (datetime.today() + timedelta(days=d)).strftime("%Y-%m-%d")
        if d < 999 else "—"
    )

    resultado = resultado.rename(columns={"cantidad": "stock_actual", "nombre": "producto"})
    resultado = resultado[[
        "modulo", "producto", "stock_actual",
        "consumo_promedio_diario", "dias_restantes",
        "fecha_agotamiento", "riesgo",
    ]]
    return resultado.sort_values("dias_restantes").to_dict(orient="records")


# ─────────────────────────────────────────────────────────────────────────────
# 8. RECOMENDACIÓN DE COMPRA
# ─────────────────────────────────────────────────────────────────────────────

def recomendacion_compra(dias_objetivo: int = 30) -> list[dict]:
    df = pd.DataFrame(prediccion_agotamiento())

    df["recomendacion_compra"] = (
        df["consumo_promedio_diario"] * dias_objetivo - df["stock_actual"]
    ).apply(lambda x: max(0, round(x)))

    df["prioridad_compra"] = df["riesgo"].apply(_prioridad_compra)
    df["costo_estimado"]   = df["recomendacion_compra"] * 1

    return df.sort_values("recomendacion_compra", ascending=False).to_dict(orient="records")


# ─────────────────────────────────────────────────────────────────────────────
# 9. DETECCIÓN DE ANOMALÍAS — leave-one-out vectorizado
#    El promedio y desviación se calculan SIN incluir el día que se evalúa,
#    evitando que un valor extremo infle su propio umbral.
# ─────────────────────────────────────────────────────────────────────────────

import numpy as np
import pandas as pd

import numpy as np
import pandas as pd


def detectar_anomalias(
    umbral_z: float = 2.5,
    multiplicador_minimo: float = 3.0,
    min_dias_historial: int = 3
) -> list[dict]:

    mov = _cargar_movimientos()

    # Solo salidas
    salidas = mov[mov["tipo"] == "Salida"].copy()

    if salidas.empty:
        return []

    # =========================
    # LIMPIEZA DE DATOS
    # =========================

    # Convertir fechas correctamente
    salidas["dia"] = pd.to_datetime(
        salidas["dia"],
        errors="coerce"
    ).dt.date

    # Convertir cantidades a número
    salidas["cantidad"] = pd.to_numeric(
        salidas["cantidad"],
        errors="coerce"
    )

    # Eliminar filas inválidas
    salidas = salidas.dropna(
        subset=["dia", "cantidad", "producto", "modulo"]
    )

    # =========================
    # AGRUPAR CONSUMO POR DÍA
    # =========================

    diario = (
        salidas.groupby(
            ["modulo", "producto", "dia"],
            as_index=False
        )["cantidad"]
        .sum()
    )

    resultados = []

    # =========================
    # ANALIZAR CADA PRODUCTO
    # =========================

    for (modulo, producto), grupo in diario.groupby(
        ["modulo", "producto"]
    ):

        grupo = grupo.sort_values("dia").reset_index(drop=True)

        # Necesitamos historial suficiente
        if len(grupo) < min_dias_historial:
            continue

        cantidades = grupo["cantidad"].values

        for i in range(len(grupo)):

            actual = cantidades[i]

            # Historial SIN el día actual
            historial = np.delete(cantidades, i)

            # Evitar históricos vacíos
            if len(historial) < 2:
                continue

            promedio = historial.mean()
            std = historial.std(ddof=1)

            # Evitar división por cero
            if std == 0:
                std = 1

            # Z-score
            z_score = (actual - promedio) / std

            # Debe superar bastante el promedio
            supera_promedio = (
                actual > promedio * multiplicador_minimo
            )

            # Debe ser estadísticamente raro
            es_anomalia = (
                z_score >= umbral_z
                and supera_promedio
            )

            if es_anomalia:

                porcentaje_exceso = (
                    ((actual - promedio) / promedio) * 100
                    if promedio > 0 else 0
                )

                # Severidad
                if porcentaje_exceso > 500:
                    severidad = "EXTREMA"
                elif porcentaje_exceso > 300:
                    severidad = "ALTA"
                else:
                    severidad = "MODERADA"

                resultados.append({
                    "modulo": modulo,
                    "producto": producto,
                    "dia": str(grupo.iloc[i]["dia"]),
                    "cantidad": round(float(actual), 2),
                    "promedio": round(float(promedio), 2),
                    "desviacion": round(float(std), 2),
                    "z_score": round(float(z_score), 2),
                    "porcentaje_exceso": round(float(porcentaje_exceso), 1),
                    "severidad": severidad
                })

    # Ordenar por gravedad
    resultados = sorted(
        resultados,
        key=lambda x: x["z_score"],
        reverse=True
    )

    return resultados

# ─────────────────────────────────────────────────────────────────────────────
# 10. FORECAST DE CONSUMO (7 / 30 / 90 días)
# ─────────────────────────────────────────────────────────────────────────────

def forecast_consumo() -> list[dict]:
    mov     = _cargar_movimientos()
    salidas = mov[mov["tipo"] == "Salida"]

    diario = (
        salidas.groupby(["modulo", "producto", "dia"])["cantidad"]
        .sum().reset_index()
    )
    promedio = (
        diario.groupby(["modulo", "producto"])["cantidad"]
        .agg(consumo_promedio_diario="mean", varianza="std")
        .reset_index()
    )
    promedio["varianza"] = promedio["varianza"].fillna(0).round(2)

    for dias in (7, 30, 90):
        promedio[f"prediccion_{dias}_dias"] = (
            promedio["consumo_promedio_diario"] * dias
        ).round(1)

    promedio["consumo_promedio_diario"] = promedio["consumo_promedio_diario"].round(2)

    return (
        promedio.sort_values("prediccion_30_dias", ascending=False)
        .to_dict(orient="records")
    )


# ─────────────────────────────────────────────────────────────────────────────
# 11. TENDENCIA TEMPORAL
# ─────────────────────────────────────────────────────────────────────────────

def tendencia_consumo() -> list[dict]:
    mov     = _cargar_movimientos()
    salidas = mov[mov["tipo"] == "Salida"]

    diario = (
        salidas.groupby("dia")["cantidad"]
        .sum().reset_index()
        .rename(columns={"cantidad": "consumo"})
        .sort_values("dia")
    )
    diario["ma7"]  = diario["consumo"].rolling(7,  min_periods=1).mean().round(1)
    diario["ma30"] = diario["consumo"].rolling(30, min_periods=1).mean().round(1)
    diario["dia"]  = diario["dia"].astype(str)

    return diario.to_dict(orient="records")


# ─────────────────────────────────────────────────────────────────────────────
# 12. EFICIENCIA DE INVENTARIO
# ─────────────────────────────────────────────────────────────────────────────

def eficiencia_inventario() -> list[dict]:
    stock_df = _cargar_stock()
    mov      = _cargar_movimientos()
    salidas  = mov[mov["tipo"] == "Salida"]

    consumo = (
        salidas.groupby(["modulo", "producto"])["cantidad"]
        .sum().reset_index()
        .rename(columns={"cantidad": "consumo_total"})
    )

    df = pd.merge(
        stock_df, consumo,
        left_on=["modulo", "nombre"],
        right_on=["modulo", "producto"],
        how="left"
    ).drop(columns=["producto"])

    df = df.fillna(0)
    df["consumo_total"] = df["consumo_total"].astype(float)
    df["stock_inicial"] = df["cantidad"] + df["consumo_total"]
    df["tasa_rotacion"] = (df["consumo_total"] / (df["stock_inicial"] + 1)).round(4)
    df["estado"]        = df["tasa_rotacion"].apply(
        lambda r: "ÓPTIMO" if r >= 0.6 else "NORMAL" if r >= 0.3 else "LENTO"
    )
    df = df.rename(columns={"nombre": "producto", "cantidad": "stock_actual"})

    return (
        df[["modulo", "producto", "stock_actual", "consumo_total", "tasa_rotacion", "estado"]]
        .sort_values("tasa_rotacion", ascending=False)
        .to_dict(orient="records")
    )


# ─────────────────────────────────────────────────────────────────────────────
# 13. RESUMEN DE ALERTAS
# ─────────────────────────────────────────────────────────────────────────────

def resumen_alertas() -> dict:
    agotamiento = pd.DataFrame(prediccion_agotamiento())
    anomalias   = pd.DataFrame(detectar_anomalias())
    stock_df    = _cargar_stock()

    criticos = agotamiento[agotamiento["riesgo"] == "CRITICO"]
    altos    = agotamiento[agotamiento["riesgo"] == "ALTO"]
    agotados = stock_df[stock_df["cantidad"] == 0]

    return {
        "criticos":       criticos[["modulo", "producto", "dias_restantes", "fecha_agotamiento"]].to_dict(orient="records"),
        "alto_riesgo":    altos[["modulo", "producto", "dias_restantes"]].to_dict(orient="records"),
        "agotados":       agotados[["modulo", "nombre"]].to_dict(orient="records"),
        "anomalias_hoy":  anomalias.to_dict(orient="records"),
        "total_criticos": len(criticos),
        "total_altos":    len(altos),
        "total_agotados": len(agotados),
    }


# ─────────────────────────────────────────────────────────────────────────────
# 14. DASHBOARD EJECUTIVO COMPLETO
# ─────────────────────────────────────────────────────────────────────────────

def dashboard_ejecutivo() -> dict:
    try:
        return {
            "kpis":            obtener_kpis(),
            "top_consumidos":  top_consumidos(),
            "forecast":        forecast_consumo(),
            "anomalias":       detectar_anomalias(),
            "recomendaciones": recomendacion_compra(),
            "tendencia":       tendencia_consumo(),
            "comparativa":     comparativa_modulos(),
            "alertas":         resumen_alertas(),
            "eficiencia":      eficiencia_inventario(),
            "consumo_semanal": consumo_semanal(),
        }
    except Exception as e:
        log.error(f"Error en dashboard_ejecutivo: {e}", exc_info=True)
        return {"error": str(e)}