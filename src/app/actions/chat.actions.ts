"use server";

import { format, parseISO } from "date-fns";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { fetchAmountsInRange } from "@/app/dashboard/(overview)/dashboard-data";
import { sumAmounts } from "@/components/dashboard/spending-stats";
import {
  addDaysToDate,
  getLocalMonthBounds,
  resolveTimeZone,
  TIME_ZONE_COOKIE,
} from "@/lib/utils/local-date";
import { formatCurrency } from "@/lib/utils/currency";
import { canUseChatbot } from "@/lib/constants/chatbot";

type ChatResponse = {
  data: string | null;
  error: string | null;
};

type FinancialRecord = {
  title: string;
  amount: number;
  category: string;
  date: string;
};

/** The user's timezone, from the cookie the dashboard sets (see TimeZoneSync). */
async function getUserTimeZone() {
  const cookieStore = await cookies();
  return resolveTimeZone(cookieStore.get(TIME_ZONE_COOKIE)?.value);
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Object && "message" in error && typeof error.message === "string"
    ? error.message
    : fallback;
}

async function askGemini(question: string, userId: string, today: string): Promise<ChatResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return {
      data: null,
      error: "SpendWise AI is not configured. Add GEMINI_API_KEY to .env.local.",
    };
  }

  const supabase = await createClient();
  const [{ data: expenseRows, error: expensesError }, { data: incomeRows, error: incomeError }] =
    await Promise.all([
      supabase
        .from("expenses")
        .select("title, amount, category, date")
        .eq("user_id", userId)
        .order("date", { ascending: false })
        .range(0, 99),
      supabase
        .from("income")
        .select("title, amount, category, date")
        .eq("user_id", userId)
        .order("date", { ascending: false })
        .range(0, 99),
    ]);

  if (expensesError || incomeError) {
    return { data: null, error: expensesError?.message || incomeError?.message || "Unable to load your data." };
  }
  const expenses = (expenseRows ?? []) as FinancialRecord[];
  const income = (incomeRows ?? []) as FinancialRecord[];

  const prompt = `You are the SpendWise dashboard assistant. Answer only questions about this web app and the user's personal financial data. Do not answer general knowledge, news, medical, legal, coding, or unrelated questions. If unrelated, say you can only help with SpendWise. Be concise and do not invent data. Use the supplied records when relevant.

User question: ${question}
Today's date is ${today}. Interpret relative dates such as "yesterday" from this date. Expense dates are stored as YYYY-MM-DD.

Recent expense records:
${JSON.stringify(expenses)}

Recent income records:
${JSON.stringify(income)}

For a total or calculation question, reply with one complete short sentence containing the final amount. Never stop mid-sentence. If there are no matching records, say the total is ₹0.00 rather than only saying 0.`;

  try {
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const requestBody = JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2, maxOutputTokens: 500 },
    });
    const requestGemini = () =>
      fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: requestBody,
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });

    let response = await requestGemini();

    if (response.status === 429 || response.status >= 500) {
      await new Promise((resolve) => setTimeout(resolve, 500));
      response = await requestGemini();
    }

    if (!response.ok) {
      const errorBody = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;
      const statusMessage =
        response.status === 400 || response.status === 401 || response.status === 403
          ? "Check that GEMINI_API_KEY is valid and that the Gemini API is enabled."
          : response.status === 404
            ? `The Gemini model "${model}" is unavailable.`
            : "SpendWise AI could not answer right now.";
      console.error("Gemini request failed", {
        status: response.status,
        message: errorBody?.error?.message,
      });
      return { data: null, error: `${statusMessage} Please try again.` };
    }

    const result = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const answer = result.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return answer
      ? { data: answer, error: null }
      : { data: null, error: "SpendWise AI returned an empty response." };
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      return { data: null, error: "SpendWise AI took too long to respond. Please try again." };
    }
    return { data: null, error: "Unable to reach SpendWise AI right now. Please try again." };
  }
}

async function getCurrentBalance(
  userId: string,
  month: { monthStart: string; monthEnd: string }
): Promise<ChatResponse> {
  const supabase = await createClient();
  const range = { from: month.monthStart, to: month.monthEnd };

  let totalIncome: number;
  let totalExpenses: number;
  try {
    // Paged, so a month with more than 1000 rows is summed in full.
    const [income, expenses] = await Promise.all([
      fetchAmountsInRange(supabase, "income", userId, range),
      fetchAmountsInRange(supabase, "expenses", userId, range),
    ]);
    totalIncome = sumAmounts(income);
    totalExpenses = sumAmounts(expenses);
  } catch (error) {
    return { data: null, error: errorMessage(error, "Unable to calculate your balance.") };
  }

  return {
    data: `Your current balance for ${format(parseISO(month.monthStart), "MMMM")} is ${formatCurrency(totalIncome - totalExpenses)} (income ${formatCurrency(totalIncome)} minus expenses ${formatCurrency(totalExpenses)}).`,
    error: null,
  };
}

async function getExpenseTotal(
  userId: string,
  startDate: string,
  endDate: string,
  periodLabel: string
): Promise<ChatResponse> {
  const supabase = await createClient();
  let total: number;
  try {
    total = sumAmounts(
      await fetchAmountsInRange(supabase, "expenses", userId, { from: startDate, to: endDate })
    );
  } catch (error) {
    return { data: null, error: errorMessage(error, "Unable to load your expenses.") };
  }

  return {
    data: `You spent ${formatCurrency(total)} ${periodLabel}.`,
    error: null,
  };
}

export async function answerDashboardQuestion(message: string): Promise<ChatResponse> {
  const question = message.trim();
  if (!question) {
    return { data: null, error: "Ask me a question about your finances." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { data: null, error: "You need to be signed in to use the dashboard assistant." };
  }

  if (user.is_anonymous || !canUseChatbot(user.email)) {
    return { data: null, error: "The dashboard assistant is not available for this account." };
  }

  const normalized = question.toLowerCase();
  const unrelatedTopicPattern =
    /\b(vscode|visual studio code|javascript|typescript|python|programming|coding|weather|news|movie|music|sports|recipe|joke|history|math|science|politics|medical|法律|legal)\b/;
  if (unrelatedTopicPattern.test(normalized)) {
    return {
      data: "I can only help with questions about SpendWise expenses, income, balance, transactions, categories, and dashboard features.",
      error: null,
    };
  }

  // "Today" and "this month" in the user's timezone, not the server's (UTC).
  const bounds = getLocalMonthBounds(new Date(), await getUserTimeZone());

  if (/\b(balance|current balance|net balance)\b/i.test(question)) {
    return getCurrentBalance(user.id, bounds);
  }

  if (
    /\b(total|how much|spent|spend|expense|expenses)\b/.test(normalized) &&
    /\bthis month\b/.test(normalized)
  ) {
    return getExpenseTotal(user.id, bounds.monthStart, bounds.monthEnd, "this month");
  }

  if (/\b(spent|spend|expense|expenses)\b/.test(normalized) && /\byesterday\b/.test(normalized)) {
    const yesterday = addDaysToDate(bounds.today, -1);
    return getExpenseTotal(user.id, yesterday, yesterday, "yesterday");
  }

  return askGemini(question, user.id, bounds.today);
}
