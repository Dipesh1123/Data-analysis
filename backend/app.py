from flask import Flask, request, send_file
from flask_cors import CORS
import pandas as pd
import pyreadstat
import io
import os

app = Flask(__name__)
CORS(app)  # Enable CORS for React frontend

@app.route('/api/export', methods=['POST'])
def export_sav():
    try:
        data = request.json
        variables = data.get('variables', [])
        rows = data.get('data', [])
        filename = data.get('filename', 'export')

        # 1. Prepare Data
        # Ensure all columns exist even if rows are empty
        df_data = {}
        for var in variables:
            var_name = var['name']
            # Extract values for this column from rows
            col_values = [row.get(var_name, None) for row in rows]
            df_data[var_name] = col_values

        df = pd.DataFrame(df_data)

        # 2. Prepare Metadata for Pyreadstat
        column_labels = []
        variable_value_labels = {}
        variable_measure = {}
        formats = {}

        for var in variables:
            name = var['name']
            
            # Label
            column_labels.append(var.get('label', name))

            # Value Labels (Categorical)
            if var.get('values'):
                # Convert list of objects {value: '1', label: 'Male'} to dict {1: 'Male'}
                val_dict = {}
                for v in var['values']:
                    try:
                        # Try to convert to float for numeric variables, keep string for string vars
                        key = float(v['value']) if var['type'] != 'String' else v['value']
                        val_dict[key] = v['label']
                    except ValueError:
                        val_dict[v['value']] = v['label']
                
                variable_value_labels[name] = val_dict

            # Measure Level
            measure_map = {
                'Scale': 'scale',
                'Ordinal': 'ordinal',
                'Nominal': 'nominal'
            }
            variable_measure[name] = measure_map.get(var.get('measure', 'Scale'), 'scale')

            # Ensure correct types in DataFrame
            if var['type'] == 'String' or var['type'] == 'Date':
                df[name] = df[name].astype(str).replace('None', '')
            else:
                # Numeric
                df[name] = pd.to_numeric(df[name], errors='coerce')

        # 3. Write to Buffer
        buffer = io.BytesIO()
        pyreadstat.write_sav(
            df,
            buffer,
            column_labels=column_labels,
            variable_value_labels=variable_value_labels,
            variable_measure=variable_measure
        )
        buffer.seek(0)

        return send_file(
            buffer,
            as_attachment=True,
            download_name=f"{filename}.sav",
            mimetype="application/x-spss-sav"
        )

    except Exception as e:
        print(f"Error: {e}")
        return {"error": str(e)}, 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port, debug=True)
