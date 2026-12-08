"use client";

import { CheckCircleIcon, StarIcon, ThumbsDownIcon, ThumbsUpIcon } from "@/components/ui/icon";
import { useState } from "react";
import { PublicShell } from "@/components/layout/public-shell";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { callAction } from "@/lib/action";
import { submitPublicFeedbackAction } from "../actions";
import type { PublicClientFeedback } from "../summary";
import styles from "./public-feedback.module.css";

const starWords = ["Ruim", "Regular", "Bom", "Muito bom", "Excelente"];

// A página em que o cliente avalia o projeto, na moldura das páginas públicas da casa: a identidade da equipe no
// topo (banner e logo ao centro), a abertura ao centro e, numa coluna, a nota em estrelas, se recomenda, o
// comentário e o nome. Depois de enviar, o agradecimento no lugar do formulário.
export function PublicFeedback({ data, token }: { data: PublicClientFeedback; token: string }) {
  const [rating, setRating] = useState(0);
  const [recommend, setRecommend] = useState<boolean | null>(null);
  const [comment, setComment] = useState("");
  const [name, setName] = useState("");
  const [pending, setPending] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(data.feedback.status === "submitted");

  const submit = async () => {
    setAttempted(true);
    if (!rating || recommend === null) return;
    setPending(true);
    setError("");
    const result = await callAction(submitPublicFeedbackAction(token, { rating, wouldRecommend: recommend, comment, respondentName: name }));
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setDone(true);
  };

  const missingRating = attempted && !rating;
  const missingRecommend = attempted && recommend === null;

  return (
    <PublicShell organization={data.organization} note="Sua avaliação vai só para a equipe">
      {done ? (
        <div className={styles.success} role="status">
          <CheckCircleIcon weight="fill" aria-hidden="true" />
          <h1>Avaliação recebida</h1>
          <p>Obrigado por compartilhar sua experiência com {data.organization.name}.</p>
        </div>
      ) : (
        <form
          className={styles.form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className={styles.intro}>
            <span className={styles.eyebrow}>{data.project.name}</span>
            <h1>{data.feedback.title}</h1>
            <small>{data.project.reference}</small>
            <p>{data.feedback.prompt}</p>
          </div>

          <fieldset className={styles.question} aria-describedby={missingRating ? "avaliacao-nota-erro" : undefined}>
            <legend>Como você avalia a experiência?</legend>
            <div className={styles.stars}>
              {starWords.map((word, index) => {
                const value = index + 1;
                return (
                  <button key={word} type="button" className={styles.star} data-on={value <= rating || undefined} aria-label={`${value} de 5, ${word}`} aria-pressed={rating === value} onClick={() => setRating(value)}>
                    <StarIcon weight={value <= rating ? "fill" : "regular"} aria-hidden="true" />
                  </button>
                );
              })}
              {rating > 0 && <span className={styles.starWord}>{starWords[rating - 1]}</span>}
            </div>
            {missingRating && (
              <span id="avaliacao-nota-erro" className={styles.error} role="alert">
                Escolha uma nota de 1 a 5.
              </span>
            )}
          </fieldset>

          <fieldset className={styles.question} aria-describedby={missingRecommend ? "avaliacao-recomenda-erro" : undefined}>
            <legend>Você recomendaria nosso trabalho?</legend>
            <div className={styles.choice}>
              <button type="button" className={styles.option} aria-pressed={recommend === true} onClick={() => setRecommend(true)}>
                <ThumbsUpIcon aria-hidden="true" />
                Sim
              </button>
              <button type="button" className={styles.option} aria-pressed={recommend === false} onClick={() => setRecommend(false)}>
                <ThumbsDownIcon aria-hidden="true" />
                Não
              </button>
            </div>
            {missingRecommend && (
              <span id="avaliacao-recomenda-erro" className={styles.error} role="alert">
                Diga se recomendaria nosso trabalho.
              </span>
            )}
          </fieldset>

          <Field label="Quer contar um pouco mais?">
            <Textarea rows={4} value={comment} maxLength={1200} placeholder="O que funcionou bem ou o que podemos melhorar" onChange={(event) => setComment(event.target.value)} />
          </Field>
          <Field label="Seu nome">
            <Input value={name} maxLength={80} autoComplete="name" placeholder="Nome completo" onChange={(event) => setName(event.target.value)} />
          </Field>

          {error && (
            <p className={styles.error} role="alert">
              {error}
            </p>
          )}
          <div className={styles.submit}>
            <Button type="submit" size="md" radius="md" loading={pending}>
              Enviar avaliação
            </Button>
          </div>
        </form>
      )}
    </PublicShell>
  );
}
