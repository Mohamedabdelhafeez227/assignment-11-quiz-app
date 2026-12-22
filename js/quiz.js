/**
 * ============================================
 * QUIZ CLASS
 * ============================================
 */

export default class Quiz {
  constructor(category, difficulty, numberOfQuestions, playerName) {
    this.category = category;
    this.difficulty = difficulty;
    this.numberOfQuestions = parseInt(numberOfQuestions, 10);
    this.playerName = playerName;
    this.score = 0;
    this.questions = [];
    this.currentQuestionIndex = 0;
  }

  buildApiUrl() {
    const params = new URLSearchParams({
      amount: this.numberOfQuestions,
    });

    if (this.category) {
      params.append('category', this.category);
    }

    if (this.difficulty) {
      params.append('difficulty', this.difficulty);
    }

    return `https://opentdb.com/api.php?${params.toString()}`;
  }

  async getQuestions() {
    const url = this.buildApiUrl();
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error('Failed to connect to the trivia server. Please try again.');
    }

    const data = await response.json();

    if (data.response_code === 1) {
      throw new Error('Not enough questions available for this category and difficulty. Try fewer questions.');
    }

    if (data.response_code === 5) {
      throw new Error('Too many requests. Please wait a few seconds and try again.');
    }

    if (data.response_code !== 0 || !data.results || data.results.length === 0) {
      throw new Error('Failed to load questions. Please try again.');
    }

    this.questions = data.results;
    this.numberOfQuestions = data.results.length;
    return this.questions;
  }

  incrementScore() {
    this.score += 1;
  }

  getCurrentQuestion() {
    if (this.currentQuestionIndex < 0 || this.currentQuestionIndex >= this.questions.length) {
      return null;
    }
    return this.questions[this.currentQuestionIndex];
  }

  nextQuestion() {
    this.currentQuestionIndex += 1;
    return !this.isComplete();
  }

  isComplete() {
    return this.currentQuestionIndex >= this.questions.length;
  }

  getScorePercentage() {
    if (this.numberOfQuestions === 0) return 0;
    return Math.round((this.score / this.numberOfQuestions) * 100);
  }

  getHighScores() {
    try {
      const saved = localStorage.getItem('quizHighScores');
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.error('Error reading high scores:', error);
      return [];
    }
  }

  isHighScore() {
    const highScores = this.getHighScores();
    const currentPercentage = this.getScorePercentage();

    if (highScores.length < 10) {
      return true;
    }

    const lowestScore = highScores[highScores.length - 1].percentage;
    return currentPercentage > lowestScore;
  }

  saveHighScore() {
    const highScores = this.getHighScores();
    const newEntry = {
      name: this.playerName,
      score: this.score,
      total: this.numberOfQuestions,
      percentage: this.getScorePercentage(),
      difficulty: this.difficulty,
      date: new Date().toISOString(),
    };

    highScores.push(newEntry);
    highScores.sort((a, b) => b.percentage - a.percentage || b.score - a.score);

    const topTen = highScores.slice(0, 10);

    try {
      localStorage.setItem('quizHighScores', JSON.stringify(topTen));
    } catch (error) {
      console.error('Error saving high scores:', error);
    }
  }

  escapeHtml(text) {
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  endQuiz() {
    const percentage = this.getScorePercentage();
    const isNewRecord = this.isHighScore();

    if (isNewRecord) {
      this.saveHighScore();
    }

    const highScores = this.getHighScores();

    const leaderboardItems = highScores
      .map((entry, idx) => {
        let rankClass = '';
        if (idx === 0) rankClass = 'gold';
        else if (idx === 1) rankClass = 'silver';
        else if (idx === 2) rankClass = 'bronze';

        return `
          <li class="leaderboard-item ${rankClass}">
            <span class="leaderboard-rank">#${idx + 1}</span>
            <span class="leaderboard-name">${this.escapeHtml(entry.name)}</span>
            <span class="leaderboard-score">${entry.percentage}%</span>
          </li>
        `;
      })
      .join('');

    return `
      <div class="game-card results-card">
        <h2 class="results-title">Quiz Complete!</h2>
        <p class="results-score-display">${this.score}/${this.numberOfQuestions}</p>
        <p class="results-percentage">${percentage}% Accuracy</p>

        ${
          isNewRecord
            ? `
          <div class="new-record-badge">
            <i class="fa-solid fa-star"></i> New High Score!
          </div>
        `
            : ''
        }

        ${
          highScores.length > 0
            ? `
          <div class="leaderboard">
            <h4 class="leaderboard-title">
              <i class="fa-solid fa-trophy"></i> Leaderboard
            </h4>
            <ul class="leaderboard-list">
              ${leaderboardItems}
            </ul>
          </div>
        `
            : ''
        }

        <div class="action-buttons">
          <button type="button" class="btn-restart">
            <i class="fa-solid fa-rotate-right"></i> Play Again
          </button>
        </div>
      </div>
    `;
  }
}