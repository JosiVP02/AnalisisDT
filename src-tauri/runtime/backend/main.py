"""
main.py — Backend FastAPI
"""
import math
import os
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from analysis import (
    dashboard_ejecutivo, obtener_kpis, top_consumidos, forecast_consumo,
    detectar_anomalias, recomendacion_compra, tendencia_consumo,
    comparativa_modulos, eficiencia_inventario, resumen_alertas,
    consumo_semanal, consumo_por_dia, analisis_productos, prediccion_agotamiento,
)

def limpiar_nan(obj):
    if isinstance(obj, float) and (math.isnan(obj) or math.isinf(obj)):
        return None
    if isinstance(obj, dict):
        return {k: limpiar_nan(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [limpiar_nan(i) for i in obj]
    return obj

app = FastAPI(title="SGICE Analytics API", version="3.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)

@app.get("/health")
def health():
    return {"status": "ok"}

@app.get("/dashboard")
def get_dashboard():
    result = dashboard_ejecutivo()
    if "error" in result:
        raise HTTPException(status_code=500, detail=result["error"])
    return limpiar_nan(result)

@app.get("/kpis")
def get_kpis():
    return limpiar_nan(obtener_kpis())

@app.get("/top-consumidos")
def get_top(limite: int = 10):
    return limpiar_nan(top_consumidos(limite=limite))

@app.get("/forecast")
def get_forecast():
    return limpiar_nan(forecast_consumo())

@app.get("/anomalias")
def get_anomalias(umbral: float = 2.0):
    return limpiar_nan(detectar_anomalias(umbral_sigma=umbral))

@app.get("/recomendaciones")
def get_recomendaciones(dias: int = 30):
    return limpiar_nan(recomendacion_compra(dias_objetivo=dias))

@app.get("/tendencia")
def get_tendencia():
    return limpiar_nan(tendencia_consumo())

@app.get("/modulos")
def get_modulos():
    return limpiar_nan(comparativa_modulos())

@app.get("/eficiencia")
def get_eficiencia():
    return limpiar_nan(eficiencia_inventario())

@app.get("/alertas")
def get_alertas():
    return limpiar_nan(resumen_alertas())

@app.get("/consumo-semanal")
def get_semanal():
    return limpiar_nan(consumo_semanal())

@app.get("/consumo-diario")
def get_diario():
    return limpiar_nan(consumo_por_dia())

@app.get("/productos")
def get_productos():
    return limpiar_nan(analisis_productos())

@app.get("/agotamiento")
def get_agotamiento():
    return limpiar_nan(prediccion_agotamiento())

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="error")