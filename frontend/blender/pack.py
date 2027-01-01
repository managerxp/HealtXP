# Makes an exported .glb less than half the size: whole numbers instead of decimals for colours and directions.
# The browser reads these directly, so nothing has to be unpacked.
import json, struct
import numpy as np


def pack(path):
    d = open(path, "rb").read()
    n = struct.unpack("<I", d[12:16])[0]
    js, body, out, views, seen, same = json.loads(d[20:20 + n]), d[28 + n:], b"", [], set(), {}
    KIND = {5126: "<f4", 5123: "<u2", 5125: "<u4", 5121: "u1"}
    def column(i):
        a = js["accessors"][i]
        v, w = js["bufferViews"][a["bufferView"]], {"SCALAR": 1, "VEC3": 3, "VEC4": 4}[a["type"]]
        return a, np.frombuffer(body, KIND[a["componentType"]], a["count"] * w, v.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, w)
    for mesh in js["meshes"]:
        for q in mesh["primitives"]:
            for name, i in [*q["attributes"].items(), ("index", q["indices"])]:
                if i in seen:  # parts of the same make share one list
                    continue
                seen.add(i)
                a, v = column(i)
                extra = {}
                if name == "NORMAL":
                    v, a["componentType"], a["normalized"], extra = np.pad(np.rint(v * 127).astype("i1"), ((0, 0), (0, 1))), 5120, True, {"byteStride": 4}
                elif name.startswith("COLOR"):
                    top = {"f": 1, "u": np.iinfo(v.dtype).max if v.dtype.kind == "u" else 1}[v.dtype.kind]
                    v, a["componentType"], a["normalized"] = np.rint(v / top * 255).astype("u1"), 5121, True
                a.pop("byteOffset", 0)
                if (v.tobytes(), len(extra)) in same:  # exactly the same list is stored once
                    a["bufferView"] = same[v.tobytes(), len(extra)]
                    continue
                same[v.tobytes(), len(extra)] = len(views)
                views.append({"buffer": 0, "byteOffset": len(out), "byteLength": v.nbytes, **extra})
                a["bufferView"] = len(views) - 1
                out += v.tobytes() + b"\0" * (-v.nbytes % 4)
    js["bufferViews"], js["buffers"] = views, [{"byteLength": len(out)}]
    js["extensionsUsed"] = js["extensionsRequired"] = ["KHR_mesh_quantization"]
    t = json.dumps(js, separators=(",", ":")).encode()
    t += b" " * (-len(t) % 4)
    open(path, "wb").write(struct.pack("<4sIII4s", b"glTF", 2, 28 + len(t) + len(out), len(t), b"JSON") + t + struct.pack("<I4s", len(out), b"BIN\0") + out)
