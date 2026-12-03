// [Integration · FeedbackPanel · 2026-11-27]: respuestas incorrectas → tarjeta con la pregunta, lo respondido y el feedback de la IA (o el texto de respaldo)
// [Patrón]: Component Test (jsdom) | [Principio]: Determinista (datos fijos, sin red)
import { render, screen, within } from "@testing-library/react";
import { FeedbackPanel } from "@/components/ai/FeedbackPanel";
import type { QuestionPublic, SessionAnswer } from "@/types/quiz";

const q = (id: string, text: string): QuestionPublic => ({ id, text, type: "multiple_choice", difficulty: "easy", position: 0 });
const a = (questionId: string, isCorrect: boolean, userAnswer: string): SessionAnswer => ({ questionId, userAnswer, isCorrect, score: isCorrect ? 10 : 0, timeTakenMs: 1000, answeredAt: "2026-11-27T00:00:00Z" });

describe("Integration · FeedbackPanel", () => {
  it("solo lista las incorrectas con el feedback de la IA o el de respaldo", () => {
    render(
      <FeedbackPanel
        questions={[q("q1", "She ___ to school."), q("q2", "I ___ happy."), q("q3", "They ___ here.")]}
        answers={[a("q1", false, "go"), a("q2", true, "am"), a("q3", false, "is")]}
        feedbacks={{ q1: { questionId: "q1", feedback: "Tercera persona: «goes».", strategy: "llm" } }}
      />,
    );
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(within(items[0]!).getByText("She ___ to school.")).toBeInTheDocument();
    expect(within(items[0]!).getByText("Tercera persona: «goes».")).toBeInTheDocument();
    expect(within(items[1]!).getByText(/Revisa el concepto clave/)).toBeInTheDocument();
    expect(screen.queryByText("I ___ happy.")).not.toBeInTheDocument();
  });

  it("sin errores → mensaje de felicitación", () => {
    render(<FeedbackPanel questions={[q("q1", "x")]} answers={[a("q1", true, "x")]} feedbacks={{}} />);
    expect(screen.getByRole("heading", { name: "Excelente desempeño" })).toBeInTheDocument();
  });
});
