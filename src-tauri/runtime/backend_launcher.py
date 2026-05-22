import sys
import os
import logging

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(BASE_DIR, "backend")
SITE_PACKAGES = os.path.join(BASE_DIR, "python", "Lib", "site-packages")

sys.path.insert(0, BACKEND_DIR)
sys.path.insert(0, SITE_PACKAGES)

os.chdir(BACKEND_DIR)

log_path = os.path.join(os.environ.get("USERPROFILE", ""), "Documents", "SmartInventory_launcher.log")
logging.basicConfig(filename=log_path, level=logging.DEBUG,
    format="%(asctime)s [%(levelname)s] %(message)s")

logging.info(f"BACKEND_DIR: {BACKEND_DIR} | existe: {os.path.exists(BACKEND_DIR)}")
logging.info(f"SITE_PACKAGES: {SITE_PACKAGES} | existe: {os.path.exists(SITE_PACKAGES)}")

try:
    import uvicorn
    logging.info("Importando main...")
    from main import app
    logging.info("main importado correctamente, arrancando uvicorn...")
    uvicorn.run(app, host="127.0.0.1", port=8000, log_level="error")
except Exception as e:
    logging.error(f"Error: {e}", exc_info=True)