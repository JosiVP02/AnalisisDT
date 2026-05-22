from sqlalchemy import create_engine, inspect, text
from sqlalchemy.pool import NullPool
import pandas as pd
from pathlib import Path
import logging
import time

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
log = logging.getLogger(__name__)

# ─────────────────────────────────────────────
# RUTAS POSIBLES DE LA BASE DE DATOS
# ─────────────────────────────────────────────
POSIBLES_RUTAS = [
    Path.home() / "OneDrive" / "Documentos" / "BASEINV" / "sgice.db",
    Path.home() / "OneDrive" / "Documents"  / "BASEINV" / "sgice.db",
    Path.home() / "Documentos" / "BASEINV" / "sgice.db",
    Path.home() / "Documents"  / "BASEINV" / "sgice.db",
]

def _encontrar_base() -> Path:
    for ruta in POSIBLES_RUTAS:
        if ruta.exists():
            log.info(f"Base de datos encontrada: {ruta}")
            return ruta
    raise FileNotFoundError(
        "No se encontró sgice.db en ninguna ubicación esperada.\n"
        f"Rutas revisadas:\n" + "\n".join(f"  - {r}" for r in POSIBLES_RUTAS)
    )

DATABASE_PATH = _encontrar_base()
DATABASE_URL  = f"sqlite:///file:{DATABASE_PATH}?mode=ro&uri=true"

# NullPool: cada consulta abre y cierra su propia conexión → siempre lee datos frescos
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False},
    poolclass=NullPool,
    echo=False,
)

log.info("Motor SQLAlchemy inicializado correctamente.")

# ─────────────────────────────────────────────
# ACCESO A DATOS (sin caché — siempre fresco)
# ─────────────────────────────────────────────
def obtener_tablas() -> list[str]:
    """Retorna la lista de tablas disponibles en la base."""
    inspector = inspect(engine)
    return inspector.get_table_names()

def obtener_tabla(nombre_tabla: str, usar_cache: bool = False) -> pd.DataFrame:
    """Carga una tabla completa desde la base de datos (sin caché)."""
    tablas_validas = obtener_tablas()
    if nombre_tabla not in tablas_validas:
        raise ValueError(
            f"Tabla '{nombre_tabla}' no existe. "
            f"Tablas disponibles: {tablas_validas}"
        )
    df = pd.read_sql(f"SELECT * FROM {nombre_tabla}", engine)
    log.debug(f"Tabla '{nombre_tabla}' cargada: {len(df)} registros.")
    return df

def ejecutar_query(query: str, params: dict | None = None) -> pd.DataFrame:
    """Ejecuta una query SQL parametrizada y retorna un DataFrame."""
    with engine.connect() as conn:
        return pd.read_sql(text(query), conn, params=params)

def invalidar_cache():
    """Mantenido por compatibilidad — no hace nada con NullPool."""
    log.info("NullPool activo: no hay caché que invalidar.")

def info_base() -> dict:
    """Retorna metadatos básicos de la base de datos."""
    tablas = obtener_tablas()
    inspector = inspect(engine)
    info = {}
    for t in tablas:
        cols = [c["name"] for c in inspector.get_columns(t)]
        df   = obtener_tabla(t)
        info[t] = {"columnas": cols, "registros": len(df)}
    return {
        "ruta": str(DATABASE_PATH),
        "tablas": info,
        "total_tablas": len(tablas),
    }