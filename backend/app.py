from flask import Flask, request, send_file, send_from_directory, after_this_request, jsonify
from flask_cors import CORS
import pandas as pd
import os
import re
import tempfile
import traceback
import sys

# Try importing pyreadstat, handle potential missing dependencies
try:
    import pyreadstat
except ImportError as e:
    print(f"CRITICAL ERROR: Failed to import pyreadstat. {e}")
    pyreadstat = None

# ------------------------------------------------------------------
# SETUP STATIC FOLDER PATHS
# ------------------------------------------------------------------
# Get the absolute path to the directory where this script is located (backend/)
base_dir = os.path.dirname(os.path.abspath(__file__))
# The React build output is in '../dist' relative to this script
dist_dir = os.path.join(base_dir, '../dist')

print(f"Server starting. Static folder set to: {dist_dir}")
if not os.path.exists(dist_dir):
    print("WARNING: dist folder not found. Frontend might not be served correctly.")

# Initialize Flask with the absolute path to the dist folder
app = Flask(__name__, static_folder=dist_dir, static_url_path='')

# Enable CORS (Optional for single-origin, but good for safety/dev)
CORS(app, resources={r"/*": {"origins": "*"}})

def sanitize_spss_name(name):
    """
    Sanitize a string to be a valid SPSS variable name.
    1. Must start with letter, @, #, or $.
    2. Only alphanumeric, ., @, #, $, or _.
    3. Max 64 bytes.
    4. Reserved words (handled by suffixing).
    """
    if not name:
        return "VAR"
    
    # Replace spaces and invalid chars with underscore
    clean = re.sub(r'[^a-zA-Z0-9_@#$]', '_', name)
    
    # Ensure it doesn't start with a number or dot (though . is invalid start anyway)
    if not re.match(r'^[a-zA-Z@#$]', clean):
        clean = 'V_' + clean
        
    # Truncate to 64 chars
    return clean[:64]

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({"status": "healthy", "pyreadstat_installed": pyreadstat is not None})

@app.route('/api/export', methods=['POST'])
def export_sav():
    try:
        print("Received export request")
        
        if pyreadstat is None:
            raise ImportError("pyreadstat library is not installed or failed to load on the server.")

        data = request.json
        if not data:
            raise ValueError("No JSON data received")

        variables = data.get('variables', [])
        rows = data.get('data', [])
        filename = data.get('filename', 'export')

        print(f"Exporting {len(rows)} rows with {len(variables)} variables.")

        # 1. Prepare Data
        df_data = {}
        variable_name_map = {} # Maps original ID/name to Sanitized SPSS Name

        for var in variables:
            original_name = var['name']
            spss_name = sanitize_spss_name(original_name)
            variable_name_map[original_name] = spss_name
            
            # Extract values for this column from rows
            col_values = [row.get(original_name, None) for row in rows]
            df_data[spss_name] = col_values

        df = pd.DataFrame(df_data)

        # 2. Prepare Metadata for Pyreadstat
        column_labels = []
        variable_value_labels = {}
        variable_measure = {}
        
        for var in variables:
            original_name = var['name']
            spss_name = variable_name_map[original_name]
            
            # Label
            column_labels.append(var.get('label', spss_name))

            # Value Labels (Categorical)
            if var.get('values'):
                val_dict = {}
                for v in var['values']:
                    try:
                        # Value labels keys must be float for numeric variables
                        key = float(v['value']) if var['type'] != 'String' else v['value']
                        val_dict[key] = v['label']
                    except ValueError:
                        val_dict[v['value']] = v['label']
                
                variable_value_labels[spss_name] = val_dict

            # Measure Level
            measure_map = {
                'Scale': 'scale',
                'Ordinal': 'ordinal',
                'Nominal': 'nominal'
            }
            variable_measure[spss_name] = measure_map.get(var.get('measure', 'Scale'), 'scale')

            # Ensure correct types in DataFrame
            if var['type'] == 'String' or var['type'] == 'Date':
                # Force object type for strings, handle missing
                df[spss_name] = df[spss_name].astype(object).fillna('')
                df[spss_name] = df[spss_name].astype(str).replace('None', '').replace('nan', '')
            else:
                # Numeric
                df[spss_name] = pd.to_numeric(df[spss_name], errors='coerce')

        # 3. Write to a temporary filesystem path (pyreadstat requires a path-like object)
        # Use tempfile.gettempdir() explicitly to be safe
        fd, tmp_path = tempfile.mkstemp(suffix='.sav')
        os.close(fd) # Close the file descriptor, we just need the path

        try:
            pyreadstat.write_sav(
                df,
                tmp_path,
                column_labels=column_labels,
                variable_value_labels=variable_value_labels,
                variable_measure=variable_measure
            )
        except Exception as write_err:
            print(f"Pyreadstat Write Error: {write_err}")
            # Ensure the temp file is removed on error
            try:
                if os.path.exists(tmp_path):
                    os.remove(tmp_path)
            except Exception:
                pass
            raise Exception(f"Failed to generate SAV file (write error): {str(write_err)}")

        # Schedule cleanup after the response is sent
        @after_this_request
        def remove_file(response):
            try:
                if os.path.exists(tmp_path):
                    os.remove(tmp_path)
            except Exception:
                pass
            return response

        return send_file(
            tmp_path,
            as_attachment=True,
            download_name=f"{filename}.sav",
            mimetype="application/x-spss-sav"
        )

    except Exception as e:
        print(f"Global Export Error: {e}")
        traceback.print_exc()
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
