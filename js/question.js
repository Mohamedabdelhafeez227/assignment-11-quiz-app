/**
 * ============================================
 * QUESTION CLASS
 * ============================================
 */

export default class Question {
  constructor(quiz, container, onQuizEnd) {
    this.quiz = quiz;
    this.container = container;
    this.onQuizEnd = onQuizEnd;
    this.questionData = quiz.getCurrentQuestion();
    this.index = quiz.currentQuestionIndex;
    this.question = this.decodeHtml(this.questionData.question);
    this.correctAnswer = this.decodeHtml(this.questionData.correct_answer);
    this.category = this.decodeHtml(this.questionData.category);
    this.difficulty = this.questionData.difficulty || quiz.difficulty;
    this.wrongAnswers = this.questionData.incorrect_answers.map((ans) =>
      this.decodeHtml(ans)
    );
    this.allAnswers = this.shuffleAnswers();
    this.answered = false;
    this.timerInterval = null;
    this.timeRemaining = 15;
    this.boundKeyHandler = this.handleKeyDown.bind(this);
  }

  decodeHtml(html) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    return doc.documentElement.textContent;
  }

  escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  shuffleAnswers() {
    const array = [...this.wrongAnswers, this.correctAnswer];
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  getProgress() {
    return Math.round(((this.index + 1) / this.quiz.numberOfQuestions) * 100);
  }

  getDifficultyIcon() {
    if (this.difficulty === 'hard') return 'fa-skull';
    if (this.difficulty === 'medium') return 'fa-face-meh';
    return 'fa-face-smile';
  }

  playSound(type) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      if (type === 'correct') {
        const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.08);
          gain.gain.setValueAtTime(0.18, now + i * 0.08);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.25);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.08);
          osc.stop(now + i * 0.08 + 0.25);
        });
      } else if (type === 'wrong') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, now);
        osc.frequency.exponentialRampToValueAtTime(110, now + 0.35);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.35);
      } else if (type === 'warning') {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0.06, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.08);
      } else if (type === 'complete') {
        const notes = [523.25, 659.25, 783.99, 1046.5];
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'triangle';
          osc.frequency.setValueAtTime(freq, now + i * 0.1);
          gain.gain.setValueAtTime(0.18, now + i * 0.1);
          gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.1 + 0.4);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + i * 0.1);
          osc.stop(now + i * 0.1 + 0.4);
        });
      }

      setTimeout(() => ctx.close().catch(() => {}), 1000);
    } catch {
      // Ignore audio errors if blocked by browser autoplay policy
    }
  }

  displayQuestion() {
    const progress = this.getProgress();
    const answersHtml = this.allAnswers
      .map(
        (answer, idx) => `
          <button type="button" class="answer-btn" data-answer="${this.escapeHtml(answer)}">
            <span class="answer-key">${idx + 1}</span>
            <span class="answer-text">${this.escapeHtml(answer)}</span>
          </button>
        `
      )
      .join('');

    const html = `
      <div class="game-card question-card">
        <div class="xp-bar-container">
          <div class="xp-bar-header">
            <span class="xp-label"><i class="fa-solid fa-bolt"></i> Progress</span>
            <span class="xp-value">Question ${this.index + 1}/${this.quiz.numberOfQuestions}</span>
          </div>
          <div class="xp-bar">
            <div class="xp-bar-fill" style="width: ${progress}%"></div>
          </div>
        </div>

        <div class="stats-row">
          <div class="stat-badge category">
            <i class="fa-solid fa-bookmark"></i>
            <span>${this.escapeHtml(this.category)}</span>
          </div>
          <div class="stat-badge difficulty ${this.difficulty}">
            <i class="fa-solid ${this.getDifficultyIcon()}"></i>
            <span>${this.difficulty}</span>
          </div>
          <div class="stat-badge timer">
            <i class="fa-solid fa-stopwatch"></i>
            <span class="timer-value">${this.timeRemaining}</span>s
          </div>
          <div class="stat-badge counter">
            <i class="fa-solid fa-gamepad"></i>
            <span>${this.index + 1}/${this.quiz.numberOfQuestions}</span>
          </div>
        </div>

        <h2 class="question-text">${this.escapeHtml(this.question)}</h2>

        <div class="answers-grid">
          ${answersHtml}
        </div>

        <p class="keyboard-hint">
          <i class="fa-regular fa-keyboard"></i> Press 1-${this.allAnswers.length} to select
        </p>

        <div class="score-panel">
          <div class="score-item">
            <div class="score-item-label">Score</div>
            <div class="score-item-value">${this.quiz.score}</div>
          </div>
        </div>
      </div>
    `;

    this.container.innerHTML = html;
    this.addEventListeners();
    this.startTimer();
  }

  handleKeyDown(e) {
    if (this.answered) return;

    const keyNum = parseInt(e.key, 10);
    if (keyNum >= 1 && keyNum <= this.allAnswers.length) {
      const buttons = this.container.querySelectorAll('.answer-btn');
      const selectedButton = buttons[keyNum - 1];
      if (selectedButton) {
        this.checkAnswer(selectedButton);
      }
    }
  }

  addEventListeners() {
    const answerButtons = this.container.querySelectorAll('.answer-btn');
    answerButtons.forEach((button) => {
      button.addEventListener('click', () => this.checkAnswer(button));
    });

    document.addEventListener('keydown', this.boundKeyHandler);
  }

  removeEventListeners() {
    document.removeEventListener('keydown', this.boundKeyHandler);
  }

  startTimer() {
    const timerBadge = this.container.querySelector('.stat-badge.timer');
    const timerValue = this.container.querySelector('.timer-value');

    this.timerInterval = setInterval(() => {
      this.timeRemaining -= 1;

      if (timerValue) {
        timerValue.textContent = this.timeRemaining;
      }

      if (this.timeRemaining <= 5 && this.timeRemaining > 0) {
        if (timerBadge) timerBadge.classList.add('warning');
        this.playSound('warning');
      }

      if (this.timeRemaining <= 0) {
        this.stopTimer();
        this.handleTimeUp();
      }
    }, 1000);
  }

  stopTimer() {
    if (this.timerInterval) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
  }

  handleTimeUp() {
    if (this.answered) return;
    this.answered = true;
    this.removeEventListeners();
    this.playSound('wrong');

    const buttons = this.container.querySelectorAll('.answer-btn');
    buttons.forEach((btn) => {
      const isCorrect =
        btn.dataset.answer.toLowerCase() === this.correctAnswer.toLowerCase();
      if (isCorrect) {
        btn.classList.add('correct-reveal');
      } else {
        btn.classList.add('disabled');
      }
    });

    const scorePanel = this.container.querySelector('.score-panel');
    if (scorePanel) {
      const timeUpEl = document.createElement('div');
      timeUpEl.className = 'time-up-message';
      timeUpEl.innerHTML = `<i class="fa-solid fa-clock"></i> TIME'S UP!`;
      scorePanel.before(timeUpEl);
    }

    this.animateQuestion(500);
  }

  checkAnswer(choiceElement) {
    if (this.answered) return;
    this.answered = true;
    this.stopTimer();
    this.removeEventListeners();

    const selectedAnswer = choiceElement.dataset.answer;
    const isCorrect =
      selectedAnswer.toLowerCase() === this.correctAnswer.toLowerCase();

    if (isCorrect) {
      choiceElement.classList.add('correct');
      this.quiz.incrementScore();
      const scoreEl = this.container.querySelector('.score-item-value');
      if (scoreEl) {
        scoreEl.textContent = this.quiz.score;
      }
      this.playSound('correct');
    } else {
      choiceElement.classList.add('wrong');
      this.highlightCorrectAnswer();
      this.playSound('wrong');
    }

    const buttons = this.container.querySelectorAll('.answer-btn');
    buttons.forEach((btn) => {
      if (btn !== choiceElement && !btn.classList.contains('correct-reveal')) {
        btn.classList.add('disabled');
      }
    });

    this.animateQuestion(500);
  }

  highlightCorrectAnswer() {
    const buttons = this.container.querySelectorAll('.answer-btn');
    buttons.forEach((btn) => {
      if (btn.dataset.answer.toLowerCase() === this.correctAnswer.toLowerCase()) {
        btn.classList.add('correct-reveal');
      }
    });
  }

  getNextQuestion() {
    if (this.quiz.nextQuestion()) {
      const nextQuestion = new Question(this.quiz, this.container, this.onQuizEnd);
      nextQuestion.displayQuestion();
    } else {
      this.playSound('complete');
      this.container.innerHTML = this.quiz.endQuiz();

      const restartBtn = this.container.querySelector('.btn-restart');
      if (restartBtn && typeof this.onQuizEnd === 'function') {
        restartBtn.addEventListener('click', () => this.onQuizEnd());
      }
    }
  }

  animateQuestion(duration = 500) {
    setTimeout(() => {
      const card = this.container.querySelector('.question-card');
      if (card) {
        card.classList.add('exit');
      }

      setTimeout(() => {
        this.getNextQuestion();
      }, duration);
    }, 1500);
  }
}