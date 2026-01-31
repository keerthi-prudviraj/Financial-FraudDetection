import { useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../contexts/AuthContext';
import { Shield, AlertTriangle, CheckCircle, Loader } from 'lucide-react';

interface FraudResult {
  is_fraudulent: boolean;
  fraud_probability: number;
  transaction_id: string;
}

export function FraudDetectionForm() {
  const { user } = useAuth();
  const [formData, setFormData] = useState({
    contract_type: 'Cash loans',
    gender: 'M',
    income: '',
    credit_amount: '',
    annuity: '',
  });
  const [result, setResult] = useState<FraudResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResult(null);
    setLoading(true);

    try {
      const transactionData = {
        user_id: user?.id,
        contract_type: formData.contract_type,
        gender: formData.gender,
        income: parseFloat(formData.income),
        credit_amount: parseFloat(formData.credit_amount),
        annuity: parseFloat(formData.annuity),
        status: 'pending',
      };

      const { data: transaction, error: insertError } = await supabase
        .from('transactions')
        .insert([transactionData])
        .select()
        .single();

      if (insertError) throw insertError;

      const apiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/fraud-detection`;
      const headers = {
        'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
      };

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          transaction_id: transaction.id,
          contract_type: formData.contract_type,
          gender: formData.gender,
          income: parseFloat(formData.income),
          credit_amount: parseFloat(formData.credit_amount),
          annuity: parseFloat(formData.annuity),
        }),
      });

      if (!response.ok) {
        throw new Error('Fraud detection service failed');
      }

      const fraudResult = await response.json();
      setResult(fraudResult);

      await supabase
        .from('transactions')
        .update({
          is_fraudulent: fraudResult.is_fraudulent,
          fraud_probability: fraudResult.fraud_probability,
          status: fraudResult.is_fraudulent ? 'rejected' : 'approved',
        })
        .eq('id', transaction.id);

    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="bg-white rounded-2xl shadow-xl p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="p-3 bg-blue-100 rounded-lg">
            <Shield className="w-8 h-8 text-blue-600" />
          </div>
          <div>
            <h2 className="text-2xl font-bold text-gray-900">Fraud Detection Analysis</h2>
            <p className="text-gray-600">Enter transaction details for real-time fraud assessment</p>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-red-600 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {result && (
          <div className={`mb-6 p-6 rounded-lg border-2 ${result.is_fraudulent ? 'bg-red-50 border-red-300' : 'bg-green-50 border-green-300'}`}>
            <div className="flex items-start gap-4">
              {result.is_fraudulent ? (
                <AlertTriangle className="w-8 h-8 text-red-600 flex-shrink-0" />
              ) : (
                <CheckCircle className="w-8 h-8 text-green-600 flex-shrink-0" />
              )}
              <div className="flex-1">
                <h3 className={`text-xl font-bold mb-2 ${result.is_fraudulent ? 'text-red-900' : 'text-green-900'}`}>
                  {result.is_fraudulent ? 'Fraudulent Transaction Detected' : 'Transaction Approved'}
                </h3>
                <p className={`text-sm mb-3 ${result.is_fraudulent ? 'text-red-700' : 'text-green-700'}`}>
                  {result.is_fraudulent
                    ? 'This transaction has been flagged as potentially fraudulent and has been rejected.'
                    : 'This transaction appears legitimate and has been approved.'}
                </p>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div className="bg-white p-3 rounded-lg">
                    <p className="text-xs text-gray-600 mb-1">Fraud Probability</p>
                    <p className="text-2xl font-bold text-gray-900">{(result.fraud_probability * 100).toFixed(1)}%</p>
                  </div>
                  <div className="bg-white p-3 rounded-lg">
                    <p className="text-xs text-gray-600 mb-1">Risk Level</p>
                    <p className="text-2xl font-bold text-gray-900">
                      {result.fraud_probability > 0.7 ? 'High' : result.fraud_probability > 0.4 ? 'Medium' : 'Low'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label htmlFor="contract_type" className="block text-sm font-medium text-gray-700 mb-2">
                Contract Type
              </label>
              <select
                id="contract_type"
                name="contract_type"
                value={formData.contract_type}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              >
                <option value="Cash loans">Cash Loans</option>
                <option value="Revolving loans">Revolving Loans</option>
              </select>
            </div>

            <div>
              <label htmlFor="gender" className="block text-sm font-medium text-gray-700 mb-2">
                Gender
              </label>
              <select
                id="gender"
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
              >
                <option value="M">Male</option>
                <option value="F">Female</option>
              </select>
            </div>

            <div>
              <label htmlFor="income" className="block text-sm font-medium text-gray-700 mb-2">
                Income Amount
              </label>
              <input
                id="income"
                name="income"
                type="number"
                step="0.01"
                required
                value={formData.income}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="50000.00"
              />
            </div>

            <div>
              <label htmlFor="credit_amount" className="block text-sm font-medium text-gray-700 mb-2">
                Credit Amount
              </label>
              <input
                id="credit_amount"
                name="credit_amount"
                type="number"
                step="0.01"
                required
                value={formData.credit_amount}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="10000.00"
              />
            </div>

            <div className="md:col-span-2">
              <label htmlFor="annuity" className="block text-sm font-medium text-gray-700 mb-2">
                Annuity Amount
              </label>
              <input
                id="annuity"
                name="annuity"
                type="number"
                step="0.01"
                required
                value={formData.annuity}
                onChange={handleChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition"
                placeholder="1500.00"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 rounded-lg transition duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader className="w-5 h-5 animate-spin" />
                Analyzing Transaction...
              </>
            ) : (
              <>
                <Shield className="w-5 h-5" />
                Analyze for Fraud
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
