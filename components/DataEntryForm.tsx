import React, { useState } from 'react';
import { SPSSVariable, MeasureType, DataRow, VariableType } from '../types';
import { Save, RefreshCw, Database, List } from 'lucide-react';
import { v4 as uuidv4 } from 'uuid';

interface DataEntryFormProps {
  variables: SPSSVariable[];
  onSubmit: (data: DataRow) => void;
  onViewDatabase: () => void;
  recordCount: number;
}

export const DataEntryForm: React.FC<DataEntryFormProps> = ({ variables, onSubmit, onViewDatabase, recordCount }) => {
  const [formData, setFormData] = useState<Record<string, any>>({});
  const [successMsg, setSuccessMsg] = useState('');

  const handleChange = (name: string, value: any) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validate simple constraints if needed
    
    const row: DataRow = {
      id: uuidv4(),
      ...formData
    };
    
    onSubmit(row);
    
    // Reset form
    setFormData({});
    setSuccessMsg('Record saved successfully!');
    setTimeout(() => setSuccessMsg(''), 3000);
    
    // Scroll to top smoothly
    const formContainer = document.getElementById('form-container');
    if(formContainer) formContainer.scrollTop = 0;
  };

  const renderInput = (v: SPSSVariable) => {
    const isCategorical = v.values && v.values.length > 0;
    
    if (isCategorical) {
      return (
        <div className="space-y-1">
          {v.values.length > 5 ? (
            <select
              id={v.name}
              className="w-full p-3 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none transition-all shadow-sm"
              value={formData[v.name] || ''}
              onChange={(e) => handleChange(v.name, e.target.value)}
            >
              <option value="">Select...</option>
              {v.values.map((opt, i) => (
                <option key={i} value={opt.value}>{opt.value} - {opt.label}</option>
              ))}
            </select>
          ) : (
            <div className="flex flex-wrap gap-3 mt-2">
              {v.values.map((opt, i) => (
                <label key={i} className={`flex items-center gap-2 cursor-pointer px-4 py-3 rounded-lg border transition-all shadow-sm
                  ${String(formData[v.name]) === String(opt.value) 
                    ? 'bg-blue-50 border-blue-500 ring-1 ring-blue-500' 
                    : 'bg-white border-slate-200 hover:border-blue-300'}`}
                >
                  <input
                    type="radio"
                    name={v.name}
                    value={opt.value}
                    checked={String(formData[v.name]) === String(opt.value)}
                    onChange={() => handleChange(v.name, opt.value)}
                    className="w-4 h-4 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="text-sm text-slate-700 font-medium">{opt.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (v.type === VariableType.Date) {
      return (
        <input
          type="date"
          id={v.name}
          className="w-full p-3 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none shadow-sm"
          value={formData[v.name] || ''}
          onChange={(e) => handleChange(v.name, e.target.value)}
        />
      );
    }

    if (v.type === VariableType.Numeric || v.measure === MeasureType.Scale) {
       return (
        <input
          type="number"
          id={v.name}
          step={v.decimals > 0 ? `0.${'0'.repeat(v.decimals - 1)}1` : '1'}
          className="w-full p-3 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none shadow-sm"
          value={formData[v.name] || ''}
          onChange={(e) => handleChange(v.name, e.target.value)}
          placeholder={`Enter number`}
        />
      );
    }

    // Default Text
    return (
      <textarea
        id={v.name}
        rows={3}
        className="w-full p-3 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:outline-none resize-y shadow-sm"
        value={formData[v.name] || ''}
        onChange={(e) => handleChange(v.name, e.target.value)}
        placeholder="Enter answer here..."
      />
    );
  };

  return (
    <div className="h-full flex flex-col items-center">
      {/* Top Controls */}
      <div className="w-full max-w-4xl mb-4 flex justify-between items-center">
        <div>
           <h2 className="text-xl font-bold text-slate-800">Data Entry</h2>
           <p className="text-sm text-slate-500">Fill out the questionnaire below.</p>
        </div>
        <button 
          onClick={onViewDatabase}
          className="flex items-center gap-2 px-4 py-2 bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 font-medium text-sm transition-colors shadow-sm"
        >
          <Database className="w-4 h-4" /> View Database ({recordCount})
        </button>
      </div>

      {/* Main Form Card */}
      <div id="form-container" className="flex-1 w-full max-w-4xl bg-white border border-slate-200 rounded-xl shadow-lg overflow-y-auto scrollbar-thin">
        <div className="p-8">
            <div className="flex justify-between items-center mb-6">
                <span className="text-xs font-semibold tracking-wider text-slate-400 uppercase">Questionnaire Form</span>
                {successMsg && (
                    <div className="flex items-center gap-2 bg-green-50 text-green-700 px-3 py-1 rounded-full text-sm font-medium animate-pulse">
                        <Save className="w-3 h-3" /> {successMsg}
                    </div>
                )}
            </div>
          
            <form onSubmit={handleSubmit} className="space-y-8">
                {variables.map((v, idx) => (
                <div key={v.id} className="p-6 bg-slate-50 rounded-xl border border-slate-100 hover:border-blue-200 transition-colors">
                    <label htmlFor={v.name} className="block mb-3">
                        <div className="flex items-baseline gap-2">
                             <span className="text-slate-400 font-bold text-sm">Q{idx+1}.</span>
                             <span className="text-base font-semibold text-slate-800 leading-snug">{v.label}</span>
                        </div>
                        <div className="ml-7 mt-1 text-xs text-slate-400 font-mono">variable: {v.name}</div>
                    </label>
                    <div className="ml-7">
                        {renderInput(v)}
                    </div>
                </div>
                ))}

                <div className="sticky bottom-0 bg-white/95 backdrop-blur pt-6 pb-4 border-t border-slate-100 flex justify-end">
                    <button
                        type="submit"
                        className="flex items-center gap-2 py-3 px-8 border border-transparent rounded-lg shadow-md text-base font-medium text-white bg-indigo-600 hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-indigo-500 transition-all hover:scale-105"
                    >
                        <Save className="w-5 h-5" /> Save Record & Next
                    </button>
                </div>
            </form>
        </div>
      </div>
    </div>
  );
};