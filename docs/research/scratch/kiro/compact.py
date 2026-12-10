import json, sys
def fmt(o, ind=0, width=330):
    flat = json.dumps(o, ensure_ascii=False)
    if len(flat) + ind <= width or not isinstance(o, (dict, list)):
        return flat
    pad = " " * (ind + 2)
    if isinstance(o, dict):
        items = [f'{pad}{json.dumps(k)}: {fmt(v, ind + 2, width)}' for k, v in o.items()]
        return "{\n" + ",\n".join(items) + "\n" + " " * ind + "}"
    items = [f"{pad}{fmt(v, ind + 2, width)}" for v in o]
    return "[\n" + ",\n".join(items) + "\n" + " " * ind + "]"
print(fmt(json.load(open(sys.argv[1]))))
