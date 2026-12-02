import os
import joblib
import pandas as pd
from flask import Flask, request, jsonify, render_template

app = Flask(__name__)

BASE = os.path.dirname(os.path.abspath(__file__))
bundle = joblib.load(os.path.join(BASE, 'ckd_rf.joblib'))
model = bundle['model']
features = bundle['features']

# Allowed ranges (taken from the training data) used to validate the input
RANGES = {'hemo': (3.0, 18.0), 'sg': (1.005, 1.025), 'pcv': (9, 54), 'sc': (0.4, 80),
          'rc': (2.0, 8.0), 'al': (0, 5), 'sod': (4, 165), 'pot': (2, 50)}
BINARY = ['htn', 'dm']

# SHAP is optional: if it is not installed the app still works without explanations
try:
    import shap
    explainer = shap.TreeExplainer(model)
except Exception:
    explainer = None


@app.route('/')
def home():
    return render_template('index.html')


@app.route('/api/predict', methods=['POST'])
def predict():
    data = request.get_json(silent=True) or {}
    values = {}
    for f in features:
        if f not in data:
            return jsonify(error=f'Missing value: {f}'), 400
        try:
            v = float(data[f])
        except (TypeError, ValueError):
            return jsonify(error=f'Invalid number for {f}'), 400
        if f in BINARY and v not in (0.0, 1.0):
            return jsonify(error=f'{f} must be 0 (No) or 1 (Yes)'), 400
        if f in RANGES and not (RANGES[f][0] <= v <= RANGES[f][1]):
            return jsonify(error=f'{f} must be between {RANGES[f][0]} and {RANGES[f][1]}'), 400
        values[f] = v

    row = pd.DataFrame([values])[features]
    p = float(model.predict_proba(row)[0][1])        # probability of CKD (label 1)
    result = {'probability_ckd': round(p, 4), 'label': 'CKD' if p >= 0.5 else 'Not CKD', 'contributions': None}

    if explainer is not None:
        try:
            sv = explainer.shap_values(row)
            if isinstance(sv, list):
                v_ckd = sv[1][0]
            elif sv.ndim == 3:
                v_ckd = sv[0, :, 1]
            else:
                v_ckd = sv[0]
            contrib = [{'feature': f, 'value': values[f], 'effect': round(float(e) * 100, 1)}
                       for f, e in zip(features, v_ckd)]
            result['contributions'] = sorted(contrib, key=lambda c: abs(c['effect']), reverse=True)
        except Exception:
            pass

    return jsonify(result)


if __name__ == '__main__':
    app.run(debug=True)
