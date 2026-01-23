import React, { useCallback, useState } from 'react';
import { Upload, FileText, Loader2, AlertCircle } from 'lucide-react';
// @ts-ignore
import mammoth from 'mammoth';

interface FileUploadProps {
  onFileProcessed: (base64: string, type: string, name: string) => void;
  isLoading: boolean;
}

export const FileUpload: React.FC<FileUploadProps> = ({ onFileProcessed, isLoading }) => {
  const [error, setError] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);

  const processFile = async (file: File) => {
    setError(null);
    if (!file) return;

    const validTypes = ['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain'];
    if (!validTypes.includes(file.type)) {
      setError("Please upload a PDF or Word (.docx) document.");
      return;
    }

    try {
      if (file.type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        const arrayBuffer = await file.arrayBuffer();
        const result = await mammoth.extractRawText({ arrayBuffer });
        const text = result.value;
        // Encode text to base64 safely handling utf8
        const base64 = btoa(unescape(encodeURIComponent(text)));
        // Send as text/plain which is supported by Gemini
        onFileProcessed(base64, 'text/plain', file.name);
      } else {
        const reader = new FileReader();
        reader.onload = (e) => {
          const result = e.target?.result as string;
          // Remove data URL prefix for Gemini API
          const base64 = result.split(',')[1];
          onFileProcessed(base64, file.type, file.name);
        };
        reader.onerror = () => setError("Failed to read file.");
        reader.readAsDataURL(file);
      }
    } catch (err) {
      console.error("File processing error:", err);
      setError("Failed to process file. Ensure it is a valid document.");
    }
  };

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="w-full max-w-2xl mx-auto mt-10">
      <div 
        className={`relative border-2 border-dashed rounded-xl p-12 text-center transition-all duration-300 ease-in-out
          ${dragActive ? 'border-blue-500 bg-blue-50' : 'border-slate-300 bg-white'}
          ${isLoading ? 'opacity-50 pointer-events-none' : 'hover:border-blue-400'}
        `}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
      >
        <input 
          type="file" 
          id="file-upload" 
          className="hidden" 
          accept=".pdf,.docx,.txt"
          onChange={(e) => e.target.files && processFile(e.target.files[0])}
        />
        
        <div className="flex flex-col items-center justify-center space-y-4">
          {isLoading ? (
            <>
              <Loader2 className="w-16 h-16 text-blue-600 animate-spin" />
              <div className="space-y-1">
                <p className="text-xl font-semibold text-slate-700">Analyzing Document...</p>
                <p className="text-sm text-slate-500">Thinking Mode enabled</p>
                <p className="text-xs text-slate-400">This may take a moment</p>
              </div>
            </>
          ) : (
            <>
              <div className="p-4 bg-blue-100 rounded-full">
                <Upload className="w-8 h-8 text-blue-600" />
              </div>
              <div>
                <p className="text-lg font-medium text-slate-700">
                  Drag & Drop your Questionnaire
                </p>
                <p className="text-sm text-slate-500 mt-1">
                  Supports PDF or Word (DOCX)
                </p>
              </div>
              <label 
                htmlFor="file-upload" 
                className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg shadow-sm transition-colors cursor-pointer"
              >
                Browse Files
              </label>
            </>
          )}
        </div>
      </div>

      {error && (
        <div className="mt-4 p-4 bg-red-50 text-red-700 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5" />
          <p>{error}</p>
        </div>
      )}

      {!isLoading && !error && (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
          <div className="p-4 bg-white rounded-lg border border-slate-200 shadow-sm">
            <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-2 font-bold">1</div>
            <h3 className="font-semibold text-slate-800">Analyze</h3>
            <p className="text-xs text-slate-500 mt-1">AI extracts variables from your file</p>
          </div>
          <div className="p-4 bg-white rounded-lg border border-slate-200 shadow-sm">
            <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-2 font-bold">2</div>
            <h3 className="font-semibold text-slate-800">Verify</h3>
            <p className="text-xs text-slate-500 mt-1">Review SPSS variable attributes</p>
          </div>
          <div className="p-4 bg-white rounded-lg border border-slate-200 shadow-sm">
            <div className="w-8 h-8 bg-indigo-100 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-2 font-bold">3</div>
            <h3 className="font-semibold text-slate-800">Execute</h3>
            <p className="text-xs text-slate-500 mt-1">Data entry form & database export</p>
          </div>
        </div>
      )}
    </div>
  );
};