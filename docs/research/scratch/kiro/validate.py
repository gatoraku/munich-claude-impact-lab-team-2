import json, sys
from jsonschema import Draft202012Validator
s = json.load(open("schema.json")); e = json.load(open("example.json"))
Draft202012Validator.check_schema(s)
errs = list(Draft202012Validator(s).iter_errors(e))
print("example valid" if not errs else errs)
# negative controls: each should fail
import copy
def bad(f):
    x = copy.deepcopy(e); f(x)
    n = len(list(Draft202012Validator(s).iter_errors(x))); print("negative control errors:", n); assert n > 0
bad(lambda x: x["facts"]["core.legal_name"].update(confidence=1.4))
bad(lambda x: x["facts"]["core.legal_name"].update(evidence=[]))
bad(lambda x: x["facts"]["compliance.ai_disclosure"].update(value=True))
bad(lambda x: x["facts"].update({"BadKey": x["facts"]["core.legal_name"]}))
