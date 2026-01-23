from flask import Flask, request, send_file, send_from_directory
from flask_cors import CORS
import pandas as pd
import pyreadstat
import io
import os

# ------------------------------------------------------------------
# SETUP STATIC FOLDER PATHS
# ------------------------------------------------------------------
# Get the absolute path to the directory where this script is located (backend/)
base_dir = os.path.dirname(os.path.abspath(__file__))
# The React build output is in '../dist' relative to this script
dist_dir = os.path.join(base_dir, '../dist')

# Initialize Flask with the absolute path to the dist folder
app = Flask(__name__, static_folder=dist_dir, static_url_path='')

# Enable CORS (Optional for single-origin, but good for safety/dev)
CORS(app, resources={r"/*": {"origins": "*"}})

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
        
        for var in variables:
            name = var['name']
            
            # Label
            column_labels.append(var.get('label', name))

            # Value Labels (Categorical)
            if var.get('values'):
                val_dict = {}
                for v in var['values']:
                    try:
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
                df[name] = df[name].replace('nan', '')
            else:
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

# ------------------------------------------------------------------
# FRONTEND SERVING
# ------------------------------------------------------------------

@app.route('/')
def serve():
    """Serve the React index.html"""
    if os.path.exists(os.path.join(app.static_folder, 'index.html')):
        return send_from_directory(app.static_folder, 'index.html')
    return {"status": "error", "message": "Frontend build not found in ../dist. Did you run 'npm run build'?"}, 404

@app.route('/<path:path>')
def static_proxy(path):
    """
    Serve static files (js, css, images) directly.
    If file doesn't exist, fall back to index.html for React Router handling.
    """
    # 1. Try to find the actual file in 'dist'
    if os.path.exists(os.path.join(app.static_folder, path)):
        return send_from_directory(app.static_folder, path)
    
    # 2. Fallback to index.html for client-side routing (e.g., /dashboard)
    if os.path.exists(os.path.join(app.static_folder, 'index.html')):
        return send_from_directory(app.static_folder, 'index.html')
        
    return "File not found", 404

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port)
