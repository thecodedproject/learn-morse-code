import { useState } from "react"
import { lessonTiming } from "../course"
import { createPractice, PracticeConfig, practiceLessons } from "../lib/practice"
import { Settings, SPEED_FACTOR } from "../lib/settings"
import { scaleTiming } from "../lib/timing"
import { ExerciseRunner } from "./exercise_runner"
import { ScoreRing } from "./lesson_result"
import { go } from "./use_route"
import "./practice.css"

interface Props {
  config: PracticeConfig
  settings: Settings
  onAnswered: (count: number) => void // how many have been answered so far
}

// PracticePlayer asks one question after another until the learner has had enough, then
// shows how they did
export function PracticePlayer({ config, settings, onAnswered }: Props): JSX.Element {
  const [next] = useState(() => createPractice(config, Date.now()))
  const [question, setQuestion] = useState(() => ({ number: 0, exercise: next() }))
  const [answered, setAnswered] = useState(0)
  const [right, setRight] = useState(0)
  const [finished, setFinished] = useState(false)

  // everything plays at the newest lesson's speed, as review does in a lesson
  const lessons = practiceLessons(config)
  const timing = scaleTiming(lessonTiming(lessons[lessons.length - 1]), SPEED_FACTOR[settings.speed])

  // going back from the setup screen shouldn't start a new session
  const changeSetup = () => go({ screen: "practice" }, true)
  const nextQuestion = () => setQuestion({ number: question.number + 1, exercise: next() })

  if (finished) {
    const score = right / answered
    return (
      <div className="lessonResult">
        <div className="resultBody">
          <p className="eyebrow">Practice</p>
          <div className="resultScore level1">
            <ScoreRing score={score} />
            <span className="resultPercent">{Math.round(score * 100)}%</span>
          </div>
          <h1>Good practice!</h1>
          <p className="resultMessage">{right} of {answered} right.</p>
        </div>
        <div className="resultActions">
          <button type="button" className="primary big" onClick={() => {
            nextQuestion()
            setFinished(false)
          }}>
            Keep practising
          </button>
          <button type="button" className="secondary big" onClick={changeSetup}>Change what you practise</button>
          <button type="button" className="linkButton" onClick={() => go({ screen: "home" })}>Back to home</button>
        </div>
      </div>
    )
  }

  return (
    <ExerciseRunner
      exercise={question.exercise}
      exerciseKey={String(question.number)}
      timing={timing}
      settings={settings}
      onAnswer={correct => {
        setAnswered(answered + 1)
        setRight(right + (correct ? 1 : 0))
        onAnswered(answered + 1)
      }}
      onNext={nextQuestion}
      header={<>
        <span className="practiceTally">{answered} answered · {right} right</span>
        <button
          type="button"
          className="linkButton practiceFinish"
          onClick={() => answered == 0 ? changeSetup() : setFinished(true)}
        >
          Finish
        </button>
      </>}
    />
  )
}
