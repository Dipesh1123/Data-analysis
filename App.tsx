import React, { useState } from 'react';
import { FileUpload } from './components/FileUpload';
import { VariableReview } from './components/VariableReview';
import { DataEntryForm } from './components/DataEntryForm';
import { DataTable } from './components/DataTable';
import { parseDocumentToSchema } from './services/geminiService';
import { SPSSVariable, AppPhase, DataRow } from './types';
import { FileSpreadsheet, ChevronRight, Settings } from 'lucide-react';

export default function App() {
  const [phase, setPhase] = useState<AppPhase>(AppPhase.Upload);
  const [variables, setVariables] = useState<SPSSVariable[]>([]);
  const [data, setData] = useState<DataRow[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [projectName, setProjectName] = useState("Survey Project");
  
  // New state to toggle views in Execution phase
  const [executionView, setExecutionView] = useState<'form' | 'table'>('form');

  const handleFileProcessed = async (base64: string, type: string, name: string) => {
    setIsLoading(true);
    try {
      setProjectName(name.split('.')[0]);
      const schema = await parseDocumentToSchema(base64, type);
      setVariables(schema);
      setPhase(AppPhase.Verification);
    } catch (error) {
      alert("Error parsing document. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleVariablesConfirmed = (finalVariables: SPSSVariable[]) => {
    setVariables(finalVariables);
    setPhase(AppPhase.Execution);
    setExecutionView('form'); // Reset to form view on entry
  };

  const handleDataSubmit = (row: DataRow) => {
    setData(prev => [...prev, row]);
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-indigo-600 p-2 rounded-lg">
               <FileSpreadsheet className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-800 tracking-tight">SPSS Auto-Structurer</h1>
              <p className="text-xs text-slate-500 font-medium">Powered by Gemini 3 Flash</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <div className={`px-3 py-1 rounded-full text-xs font-bold ${phase === AppPhase.Upload ? 'bg-blue-100 text-blue-700' : 'text-slate-400'}`}>1. Upload</div>
            <ChevronRight className="w-4 h-4 text-slate-300" />
            <div className={`px-3 py-1 rounded-full text-xs font-bold ${phase === AppPhase.Verification ? 'bg-blue-100 text-blue-700' : 'text-slate-400'}`}>2. Verify</div>
            <ChevronRight className="w-4 h-4 text-slate-300" />
            <div className={`px-3 py-1 rounded-full text-xs font-bold ${phase === AppPhase.Execution ? 'bg-blue-100 text-blue-700' : 'text-slate-400'}`}>3. Execute</div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 overflow-hidden flex flex-col">
        
        {phase === AppPhase.Upload && (
          <div className="flex-1 flex items-center justify-center fade-in">
            <FileUpload onFileProcessed={handleFileProcessed} isLoading={isLoading} />
          </div>
        )}

        {phase === AppPhase.Verification && (
          <div className="flex-1 h-full fade-in">
            <VariableReview 
              variables={variables} 
              onConfirm={handleVariablesConfirmed} 
              onCancel={() => setPhase(AppPhase.Upload)} 
              projectName={projectName}
            />
          </div>
        )}

        {phase === AppPhase.Execution && (
          <div className="flex-1 h-full fade-in relative">
            {executionView === 'form' ? (
              <DataEntryForm 
                variables={variables} 
                onSubmit={handleDataSubmit} 
                onViewDatabase={() => setExecutionView('table')}
                recordCount={data.length}
              />
            ) : (
              <DataTable 
                variables={variables} 
                data={data} 
                title={projectName} 
                onBackToForm={() => setExecutionView('form')}
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}