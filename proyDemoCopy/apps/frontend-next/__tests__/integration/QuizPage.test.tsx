// [Integration · catálogo de quizzes · 2026-11-27]: QuizGrid pinta una tarjeta por quiz con su enlace para presentarlo; vacío → aviso
// [Patrón]: Component Test (jsdom) | [Principio]: Determinista
import { render, screen } from "@testing-library/react";
import { QuizGrid } from "@/components/quiz/QuizGrid";
import type { QuizListItem } from "@/types/quiz";

const quiz = (id: string, title: string): QuizListItem => ({ id, title, category: "grammar", difficulty: "easy", questionsCount: 5, timePerQuestionSeconds: 30, language: "en", isPublished: true });

describe("Integration · QuizGrid", () => {
  it("una tarjeta por quiz y cada una enlaza a /quiz/:id/play", () => {
    render(<QuizGrid quizzes={[quiz("a1", "Present simple"), quiz("b2", "Past simple")]} />);
    expect(screen.getByText("Present simple")).toBeInTheDocument();
    expect(screen.getByText("Past simple")).toBeInTheDocument();
    const hrefs = screen.getAllByRole("link").map((l) => l.getAttribute("href"));
    expect(hrefs).toEqual(expect.arrayContaining(["/quiz/a1/play", "/quiz/b2/play"]));
  });

  it("sin quizzes → aviso de lista vacía", () => {
    render(<QuizGrid quizzes={[]} />);
    expect(screen.getByText("Aún no hay exámenes publicados.")).toBeInTheDocument();
  });
});
