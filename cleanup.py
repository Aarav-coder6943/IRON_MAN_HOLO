import shutil, os
base = r"C:\Users\Aarav Arora\Desktop\AI_Experiments\IRON_MAN_HOLO"
for d in ["frontend/js/core","frontend/js/engine","frontend/js/vision","frontend/js/ui","frontend/js/commands"]:
    p = os.path.join(base, d.replace("/", "\\"))
    if os.path.isdir(p):
        shutil.rmtree(p)
for f in ["frontend/js/main.js","frontend/voice/speech.js","fix_boot.py","test_config.py","test_health.py","test_server.py","server_output.txt","server.log"]:
    p = os.path.join(base, f.replace("/", "\\"))
    if os.path.isfile(p):
        os.remove(p)
os.makedirs(os.path.join(base,"frontend","js"), exist_ok=True)
try: shutil.rmtree(os.path.join(base,"frontend","voice"))
except Exception: pass
print("cleaned:", sorted(os.listdir(os.path.join(base,"frontend"))))
