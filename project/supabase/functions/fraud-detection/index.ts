import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

interface TransactionData {
  transaction_id: string;
  contract_type: string;
  gender: string;
  income: number;
  credit_amount: number;
  annuity: number;
}

function detectFraud(data: TransactionData): { is_fraudulent: boolean; fraud_probability: number } {
  let fraudScore = 0;
  let maxScore = 100;

  if (data.credit_amount > data.income * 5) {
    fraudScore += 30;
  }

  if (data.credit_amount > 100000) {
    fraudScore += 20;
  }

  const annuityRatio = data.annuity / data.credit_amount;
  if (annuityRatio > 0.2 || annuityRatio < 0.01) {
    fraudScore += 15;
  }

  if (data.income < 10000) {
    fraudScore += 15;
  }

  const creditToIncomeRatio = data.credit_amount / data.income;
  if (creditToIncomeRatio > 3) {
    fraudScore += 20;
  }

  if (data.contract_type === 'Revolving loans' && data.credit_amount > 50000) {
    fraudScore += 10;
  }

  if (data.income > 200000 && data.credit_amount < 5000) {
    fraudScore += 10;
  }

  const probability = Math.min(fraudScore / maxScore, 1);
  const isFraudulent = probability > 0.5;

  return {
    is_fraudulent: isFraudulent,
    fraud_probability: probability,
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 200,
      headers: corsHeaders,
    });
  }

  try {
    const data: TransactionData = await req.json();

    if (!data.transaction_id || !data.contract_type || !data.gender || 
        data.income === undefined || data.credit_amount === undefined || data.annuity === undefined) {
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    const result = detectFraud(data);

    const response = {
      transaction_id: data.transaction_id,
      is_fraudulent: result.is_fraudulent,
      fraud_probability: result.fraud_probability,
      message: result.is_fraudulent 
        ? 'Transaction flagged as potentially fraudulent' 
        : 'Transaction approved',
    };

    return new Response(
      JSON.stringify(response),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error) {
    return new Response(
      JSON.stringify({ error: error.message || 'Internal server error' }),
      {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});