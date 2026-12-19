import { useEffect, useMemo, useRef, useState } from "react"
import { LessonRef, lessonContext, lessonTiming } from "../course"
import { generateLesson } from "../lib/lesson_gen"
import { displayText } from "../lib/morse"
import { PlayState, player } from "../lib/player"
import { Settings, SPEED_FACTOR } from "../lib/settings"
import { scaleTiming, Timing } from "../lib/timing"
import { ExerciseRunner } from "./exercise_runner"
import { SpeakerIcon } from "./exercises/listen_exercise"
import { LessonResult } from "./lesson_result"
import { MorseCode } from "./morse_code"
import "./lesson_player.css"

interface Props {
  lessonRef: LessonRef
  settings: Settings
  onFinish: (score: number) => void
  onQuit: () => void
  onNext?: () => void
}

type Phase = "intro" | "exercises" | "result"

// LessonPlayer runs a lesson: the new letters or words to start with, then the
// exercises one at a time, then the score.
export function LessonPlayer({ lessonRef, settings, onFinish, onQuit, onNext }: Props): JSX.Element {
  const { lesson } = lessonRef
  const [seed, setSeed] = useState(() => Date.now())
  const [phase, setPhase] = useState<Phase>("intro")
  const [index, setIndex] = useState(0)
  const [results, setResults] = useState<boolean[]>([])

  const exercises = useMemo(
    () => generateLesson(lesson, lessonContext(lessonRef), settings.exerciseCount, seed),
    [lesson, seed],
  )
  const timing = scaleTiming(lessonTiming(lessonRef), SPEED_FACTOR[settings.speed])

  const start = () => {
    player.ensure()
    setIndex(0)
    setResults([])
    setPhase("exercises")
  }

  const next = () => {
    setIndex(index + 1)
    if (index + 1 >= exercises.length) {
      setPhase("result")
    }
  }

  // the score goes in once, as the result appears
  const score = results.length == 0 ? 0 : results.filter(r => r).length / exercises.length
  useEffect(() => {
    if (phase == "result") {
      onFinish(score)
    }
  }, [phase])

  const retry = () => {
    setSeed(s => s + 1)
    start()
  }

  if (phase == "intro") {
    return <LessonIntro lessonRef={lessonRef} timing={timing} onStart={start} onQuit={onQuit} />
  }
  if (phase == "result") {
    return (
      <LessonResult
        score={score}
        isTest={lessonRef.isTest}
        title={lesson.title}
        onRetry={retry}
        onNext={onNext}
        onBack={onQuit}
      />
    )
  }

  const done = results.length
  return (
    <ExerciseRunner
      exercise={exercises[index]}
      exerciseKey={`${seed}-${index}`}
      timing={timing}
      settings={settings}
      onAnswer={correct => setResults(r => [...r, correct])}
      onNext={next}
      header={<>
        <button type="button" className="iconButton" onClick={onQuit} aria-label="Leave the lesson">
          <CloseIcon />
        </button>
        <div className="progressBar" role="progressbar" aria-valuemin={0} aria-valuemax={exercises.length} aria-valuenow={done}>
          <div className="progressFill" style={{ width: `${(done / exercises.length) * 100}%` }} />
        </div>
      </>}
    />
  )
}

function LessonIntro({ lessonRef, timing, onStart, onQuit }: {
  lessonRef: LessonRef, timing: Timing, onStart: () => void, onQuit: () => void,
}): JSX.Element {
  const { lesson, isTest, chapter, lessonIndex } = lessonRef
  const [playing, setPlaying] = useState<string>()
  const [playState, setPlayState] = useState<PlayState>()
  const playCount = useRef(0)
  useEffect(() => () => player.stop(), [])

  const play = (text: string) => {
    const id = ++playCount.current
    setPlaying(text)
    player.play(text, timing, setPlayState).then(() => {
      // playing again cuts off the last one, which mustn't then mark the new one as over
      if (id == playCount.current) {
        setPlaying(undefined)
      }
    })
  }

  // the new items to meet before starting (a test has nothing new)
  const items = isTest ? [] : lesson.newItems
  return (
    <div className="lessonIntro">
      <header className="lessonTop">
        <button type="button" className="iconButton" onClick={onQuit} aria-label="Back to the chapter">
          <CloseIcon />
        </button>
      </header>
      <div className="lessonIntroBody">
        <p className="eyebrow">{chapter.title} · {isTest ? "Test" : `Lesson ${lessonIndex + 1}`}</p>
        <h1>{lesson.title}</h1>
        {lesson.intro && <p className="lessonIntroText">{lesson.intro}</p>}

        {items.length > 0 && (
          <ul className="introItems">
            {items.map(item => (
              // a phrase or a long word gets a whole row, so its code isn't squeezed
              <li key={item.text} className={/ /.test(item.text.trim()) || displayText(item.text).length > 6 ? "wide" : undefined}>
                <button type="button" className={`introItem${playing == item.text ? " playing" : ""}`} onClick={() => play(item.text)}>
                  <span className="introItemText">{displayText(item.text)}</span>
                  <MorseCode text={item.text} size="small" playState={playing == item.text ? playState : undefined} />
                  {item.meaning && <span className="introItemMeaning">{item.meaning}</span>}
                  <span className="introItemPlay"><SpeakerIcon /></span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {items.length > 0 && <p className="hintText">Tap each one to hear it.</p>}
      </div>
      <div className="lessonIntroFooter">
        <button type="button" className="primary big" onClick={onStart}>
          {isTest ? "Start the test" : "Start"}
        </button>
      </div>
    </div>
  )
}

export function CloseIcon(): JSX.Element {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  )
}
