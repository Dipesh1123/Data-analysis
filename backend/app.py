from flask import Flask, request, send_file, send_from_directory, after_this_request, jsonify, make_response
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix
import pandas as pd
import os
import re
import tempfile
import traceback
import sys
import io

# Try importing pyreadstat, handle potential missing dependencies
try:
    import pyreadstat
except ImportError as e:
    print(f"CRITICAL ERROR: Failed to import pyreadstat. {e}")
    pyreadstat = None

# ------------------------------------------------------------------
# SETUP STATIC FOLDER PATHS
# ------------------------------------------------------------------
base_dir = os.path.dirname(os.path.abspath(__file__))
dist_dir = os.path.join(base_dir, '../dist')

print(f"Server starting. Static folder set to: {dist_dir}")
if not os.path.exists(dist_dir):
    print("WARNING: dist folder not found. Frontend might not be served correctly.")

# Initialize Flask
app = Flask(__name__, static_folder=dist_dir, static_url_path='')

# 1. Increase Max Content Length (16MB) to allow larger JSON payloads
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024

# 2. Fix Proxy Headers (Critical for Render/HTTPS)
app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1, x_prefix=1)

# 3. Enable CORS aggressively to prevent 'Failed to fetch' blocks
CORS(app, resources={r"/*": {"origins": "*"}}, supports_credentials=True)

def sanitize_spss_name(name):
    """
    Sanitize a string to be a valid SPSS variable name.
    """
    if not name:
        return "VAR"
    # Replace spaces/invalid chars with underscore
    clean = re.sub(r'[^a-zA-Z0-9_@#$]', '_', name)
    # Ensure starts with valid char
    if not re.match(r'^[a-zA-Z@#$]', clean):
        clean = 'V_' + clean
    return clean[:64]

@app.before_request
def log_request_info():
    if request.path.startswith('/api'):
        print(f"API Request: {request.method} {request.path} | Origin: {request.headers.get('Origin')}")

@app.route('/api/health', methods=['GET'])
def health_check():
    return jsonify({"status": "healthy", "pyreadstat_installed": pyreadstat is not None})

@app.route('/api/export', methods=['POST', 'OPTIONS'])
def export_sav():
    # Handle preflight explicitly if needed
    if request.method == 'OPTIONS':
        response = make_response()
        response.headers.add("Access-Control-Allow-Origin", "*")
        response.headers.add("Access-Control-Allow-Headers", "*")
        response.headers.add("Access-Control-Allow-Methods", "POST, OPTIONS")
        return response

    tmp_path = None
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
        variable_name_map = {} 
        used_names = set()

        for var in variables:
            original_name = var['name']
            spss_name = sanitize_spss_name(original_name)
            
            # Handle duplicate names
            if spss_name in used_names:
                counter = 1
                while f"{spss_name}_{counter}" in used_names:
                    counter += 1
                spss_name = f"{spss_name}_{counter}"
            
            used_names.add(spss_name)
            variable_name_map[original_name] = spss_name
            
            col_values = [row.get(original_name, None) for row in rows]
            df_data[spss_name] = col_values

        df = pd.DataFrame(df_data)

        # 2. Prepare Metadata
        column_labels = []
        variable_value_labels = {}
        variable_measure = {}
        
        for var in variables:
            original_name = var['name']
            spss_name = variable_name_map[original_name]
            
            column_labels.append(var.get('label', spss_name))

            if var.get('values'):
                val_dict = {}
                for v in var['values']:
                    try:
                        key = float(v['value']) if var['type'] != 'String' else v['value']
                        val_dict[key] = v['label']
                    except ValueError:
                        val_dict[v['value']] = v['label']
                variable_value_labels[spss_name] = val_dict

            measure_map = {'Scale': 'scale', 'Ordinal': 'ordinal', 'Nominal': 'nominal'}
            variable_measure[spss_name] = measure_map.get(var.get('measure', 'Scale'), 'scale')

            if var['type'] == 'String' or var['type'] == 'Date':
                df[spss_name] = df[spss_name].astype(object).fillna('')
                df[spss_name] = df[spss_name].astype(str).replace('None', '').replace('nan', '')
            else:
                df[spss_name] = pd.to_numeric(df[spss_name], errors='coerce')

        # 3. Write to temp file then read to memory
        # This avoids file locking issues with send_file on some platforms
        fd, tmp_path = tempfile.mkstemp(suffix='.sav')
        os.close(fd)

        print(f"Writing to temp file: {tmp_path}")
        try:
            pyreadstat.write_sav(
                df,
                tmp_path,
                column_labels=column_labels,
                variable_value_labels=variable_value_labels,
                variable_measure=variable_measure
            )
            
            # Read back into memory
            with open(tmp_path, 'rb') as f:
                file_bytes = f.read()
                
            print(f"Successfully created SAV file. Size: {len(file_bytes)} bytes")
            
        except Exception as write_err:
            print(f"Pyreadstat Write Error: {write_err}")
            raise Exception(f"Failed to generate SAV file: {str(write_err)}")
        finally:
            # Clean up temp file immediately
            if os.path.exists(tmp_path):
                try:
                    os.remove(tmp_path)
                    print("Temp file cleaned up.")
                except Exception as e:
                    print(f"Warning: Could not remove temp file: {e}")

        # Send from memory
        mem_file = io.BytesIO(file_bytes)
        mem_file.seek(0)

        return send_file(
            mem_file,
            as_attachment=True,
            download_name=f"{filename}.sav",
            mimetype="application/x-spss-sav"
        )

    except Exception as e:
        print(f"Global Export Error: {e}")
        traceback.print_exc()
        # Clean up if error occurred before finally block
        if tmp_path and os.path.exists(tmp_path):
            try:
                os.remove(tmp_path)
            except:
                pass
        return jsonify({"error": str(e)}), 500

# ------------------------------------------------------------------
# FRONTEND SERVING
# ------------------------------------------------------------------

@app.route('/')
def serve():
    if os.path.exists(os.path.join(app.static_folder, 'index.html')):
        return send_from_directory(app.static_folder, 'index.html')
    return jsonify({"status": "error", "message": "Frontend build not found"}), 404

@app.route('/<path:path>')
def static_proxy(path):
    if os.path.exists(os.path.join(app.static_folder, path)):
        return send_from_directory(app.static_folder, path)
    
    # Client-side routing fallback
    if os.path.exists(os.path.join(app.static_folder, 'index.html')):
        return send_from_directory(app.static_folder, 'index.html')
        
    return "File not found", 404

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 5000))
    app.run(host='0.0.0.0', port=port)
