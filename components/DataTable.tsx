import React, { useState } from 'react';
import { SPSSVariable, DataRow } from '../types';
import { Download, Database, Table, FileSpreadsheet, ArrowLeft, Plus } from 'lucide-react';
import { API_ENDPOINTS } from '../config';

interface DataTableProps {
  variables: SPSSVariable[];
  data: DataRow[];
  title: string;
  onBackToForm: () => void;
}

export const DataTable: React.FC<DataTableProps> = ({ variables, data, title, onBackToForm }) => {
  const [isExporting, setIsExporting] = useState(false);

  const exportCSV = () => {
    const headers = variables.map(v => v.name).join(',');
    const rows = data.map(row => 
      variables.map(v => {
        const val = row[v.name];
        // Handle strings with commas
        return typeof val === 'string' && val.includes(',') ? `"${val}"` : (val ?? '');
      }).join(',')
    ).join('\n');

    const csvContent = "data:text/csv;charset=utf-8," + headers + "\n" + rows;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${title.replace(/\s+/g, '_')}_data.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const exportSav = async () => {
    setIsExporting(true);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60s timeout

    try {
      const response = await fetch(API_ENDPOINTS.EXPORT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          variables: variables,
          data: data,
          filename: `${title}_data`
        }),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        let errorMsg = 'Unknown error';
        try {
            const errorData = await response.json();
            errorMsg = errorData.error || errorData.message || JSON.stringify(errorData);
        } catch (e) {
            errorMsg = await response.text();
        }
        throw new Error(`Server Error (${response.status}): ${errorMsg}`);
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${title}_data.sav`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (error: any) {
      console.error(error);
      if (error.name === 'AbortError') {
        alert("Export timed out. The server took too long to respond. Please try again or check the backend logs.");
      } else {
        alert(`Failed to export .SAV file.\n\nError details: ${error.message}\n\nIf you are seeing a 404 or 500 error, ensure the backend is running correctly.`);
      }
    } finally {
      setIsExporting(false);
      clearTimeout(timeoutId);
    }
  };

  return (
    <div className="flex flex-col h-full bg-white rounded-xl shadow-lg border border-slate-200">
      <div className="p-4 border-b border-slate-200 flex justify-between items-center bg-slate-50 rounded-t-xl">
        <div className="flex items-center gap-4">
          <button 
             onClick={onBackToForm}
             className="p-2 hover:bg-white rounded-full transition-colors text-slate-600 hover:text-indigo-600 border border-transparent hover:border-slate-200 hover:shadow-sm"
             title="Back to Data Entry"
          >
             <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-2 border-l border-slate-300 pl-4">
            <Database className="w-5 h-5 text-indigo-600" />
            <div>
                <h3 className="text-lg font-bold text-slate-800">Database View</h3>
                <p className="text-xs text-slate-500">{data.length} records</p>
            </div>
          </div>
        </div>
        
        <div className="flex gap-2">
          <button 
             onClick={onBackToForm}
             className="hidden sm:flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 border border-indigo-100 rounded-lg hover:bg-indigo-100 font-medium text-sm transition-colors"
          >
             <Plus className="w-4 h-4" /> Add Record
          </button>
          <div className="w-px h-8 bg-slate-300 mx-1 hidden sm:block"></div>
          <button 
            onClick={exportCSV}
            disabled={data.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm transition-colors"
          >
            <Table className="w-4 h-4" /> Export CSV
          </button>
          <button 
            onClick={exportSav}
            disabled={data.length === 0 || isExporting}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm transition-colors shadow-sm"
          >
            <Download className="w-4 h-4" /> {isExporting ? 'Generating...' : 'Export .SAV'}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto scrollbar-thin">
        <table className="min-w-max w-full text-sm text-left border-collapse">
          <thead className="bg-slate-100 text-slate-600 sticky top-0 z-10 shadow-sm">
            <tr>
              <th className="p-3 border-b border-slate-200 font-semibold w-12 text-center">#</th>
              {variables.map(v => (
                <th key={v.id} className="p-3 border-b border-slate-200 font-semibold min-w-[120px]">
                  <div className="flex flex-col">
                    <span>{v.name}</span>
                    <span className="text-[10px] font-normal text-slate-400 truncate max-w-[200px]" title={v.label}>{v.label}</span>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.length === 0 ? (
              <tr>
                <td colSpan={variables.length + 1} className="p-20 text-center text-slate-400">
                  <div className="flex flex-col items-center gap-4">
                    <div className="p-4 bg-slate-50 rounded-full">
                         <Table className="w-12 h-12 opacity-20" />
                    </div>
                    <div>
                        <p className="text-lg font-medium text-slate-600">Database is empty</p>
                        <p className="text-sm">Go back to the form to add your first record.</p>
                    </div>
                    <button 
                        onClick={onBackToForm}
                        className="mt-2 px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                        Go to Form
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              data.map((row, idx) => (
                <tr key={row.id} className="hover:bg-blue-50/50 transition-colors">
                  <td className="p-3 border-b border-slate-100 text-slate-500 text-center bg-slate-50/50 font-mono text-xs">{idx + 1}</td>
                  {variables.map(v => (
                    <td key={v.id} className="p-3 border-b border-slate-100 text-slate-700">
                      {row[v.name] ?? <span className="text-slate-300 italic">null</span>}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};