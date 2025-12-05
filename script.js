(function(){
  // helpers
  const $ = sel => document.querySelector(sel);
  const $$ = sel => Array.from(document.querySelectorAll(sel));
  const safeJSON = (v, fallback) => {
    try { return JSON.parse(v); } catch(e) { return fallback; }
  };

  // ---------------- AUTH (signup/login) ----------------
  function ensureUsersStore(){
    if(!localStorage.getItem('PQ_users')) localStorage.setItem('PQ_users', JSON.stringify({}));
  }

  function handleSignup(){
    const form = $('#signupForm');
    if(!form) return;
    form.addEventListener('submit', e => {
      e.preventDefault();
      ensureUsersStore();
      const name = $('#name').value.trim();
      const email = $('#email').value.trim().toLowerCase();
      const password = $('#password').value;
      if(!name || !email || !password){
        alert('Please fill all fields.');
        return;
      }
      if(password.length < 6){
        alert('Password must be at least 6 characters.');
        return;
      }
      const users = safeJSON(localStorage.getItem('PQ_users'), {});
      if(users[email]){
        alert('An account with this email already exists. Please login.');
        window.location.href = 'login.html';
        return;
      }
      users[email] = { name, email, password };
      localStorage.setItem('PQ_users', JSON.stringify(users));
      localStorage.setItem('PQ_currentUser', JSON.stringify(users[email]));
      // redirect to quiz
      window.location.href = 'index.html';
    });
  }

  function handleLogin(){
    const form = $('#loginForm');
    if(!form) return;
    form.addEventListener('submit', e => {
      e.preventDefault();
      ensureUsersStore();
      const email = $('#loginEmail').value.trim().toLowerCase();
      const password = $('#loginPassword').value;
      const users = safeJSON(localStorage.getItem('PQ_users'), {});
      if(!users[email] || users[email].password !== password){
        alert('Invalid credentials. Make sure you signed up and entered correct email & password.');
        return;
      }
      localStorage.setItem('PQ_currentUser', JSON.stringify(users[email]));
      window.location.href = 'index.html';
    });
  }

  // ---------------- QUIZ ----------------
  function loadQuizIfNeeded(){
    if(!document.getElementById('quizCard')) return;

    // must have questions loaded
    if(typeof QUESTIONS === 'undefined' || !Array.isArray(QUESTIONS) || QUESTIONS.length === 0){
      document.getElementById('qCardBody').innerHTML = '<p style="color:var(--muted)">No questions found.</p>';
      return;
    }

    const currentUser = safeJSON(localStorage.getItem('PQ_currentUser'), null);
    if(!currentUser){
      // not logged in
      window.location.href = 'login.html';
      return;
    }

    // UI elements
    const userWelcome = $('#welcome');
    const qIndexEl = $('#qIndex');
    const qCardBody = $('#qCardBody');
    const prevBtn = $('#prevBtn');
    const nextBtn = $('#nextBtn');
    const endBtn = $('#endBtn');
    const timerEl = $('#timer');
    const logoutBtn = $('#logoutBtn');
    const resultCard = $('#resultCard');
    const resultContent = $('#resultContent');
    const confettiRoot = $('#confetti-root');

    userWelcome.textContent = `Welcome, ${currentUser.name}`;

    const TOTAL = QUESTIONS.length;
    let index = 0;
    let answers = new Array(TOTAL).fill(null);
    let timerSec = 180; // seconds
    let timerInterval = null;
    const PASS_COUNT = Math.ceil(TOTAL * 0.8) || 4; // 80% or minimum 4

    function formatTime(sec){
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      return `${m < 10 ? '0'+m : m}:${s < 10 ? '0'+s : s}`;
    }

    function renderQuestion(){
      const Q = QUESTIONS[index];
      qIndexEl.textContent = `Question ${index+1} / ${TOTAL}`;
      qCardBody.innerHTML = `<h3 style="margin-top:0;margin-bottom:14px">${Q.q}</h3>`;

      const choicesWrap = document.createElement('div');
      choicesWrap.className = 'choices';

      Q.choices.forEach((choice, i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice';
        btn.textContent = choice;
        if(answers[index] === i) btn.classList.add('selected');
        btn.addEventListener('click', () => {
          answers[index] = i;
          // update UI selection
          choicesWrap.querySelectorAll('.choice').forEach(b => b.classList.remove('selected'));
          btn.classList.add('selected');
          // enable next
          nextBtn.disabled = false;
        });
        choicesWrap.appendChild(btn);
      });

      qCardBody.appendChild(choicesWrap);

      // prev visibility
      prevBtn.disabled = index === 0;
      // next label
      nextBtn.textContent = index === TOTAL - 1 ? 'Finish' : 'Next';
      // next enabled only if answer selected
      nextBtn.disabled = answers[index] === null;
    }

    prevBtn.addEventListener('click', () => {
      if(index > 0){ index--; qCardBody.innerHTML = ''; renderQuestion(); }
    });

    nextBtn.addEventListener('click', () => {
      if(index === TOTAL - 1){
        submitQuiz();
        return;
      }
      if(index < TOTAL - 1){ index++; qCardBody.innerHTML = ''; renderQuestion(); }
    });

    endBtn.addEventListener('click', () => {
      if(confirm('Submit quiz and view results?')) submitQuiz();
    });

    logoutBtn && logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('PQ_currentUser');
      window.location.href = 'login.html';
    });

    function startTimer(){
      timerEl.textContent = `⏳ ${formatTime(timerSec)}`;
      timerInterval = setInterval(() => {
        timerSec--;
        if(timerSec <= 0){
          clearInterval(timerInterval);
          submitQuiz();
          return;
        }
        timerEl.textContent = `⏳ ${formatTime(timerSec)}`;
        if(timerSec <= 10){
          timerEl.classList.add('timer-warning');
        } else {
          timerEl.classList.remove('timer-warning');
        }
      }, 1000);
    }

    function submitQuiz(){
      if(timerInterval) clearInterval(timerInterval);

      let score = 0;
      QUESTIONS.forEach((q,i) => {
        if(answers[i] !== null && answers[i] === q.a) score++;
      });

      // hide quiz, show result
      $('#quizCard').classList.add('d-none');
      resultCard.classList.remove('d-none');

      const percent = Math.round((score / TOTAL) * 100);
      const pass = score >= PASS_COUNT;

      if(pass){
        resultContent.innerHTML = `
          <div class="result-pass">
            <h2>🎉 You Passed!</h2>
            <p style="font-size:20px;margin:6px 0"><strong>${score}</strong> / ${TOTAL} — ${percent}%</p>
            <p>Great job, ${currentUser.name} 🎉</p>
          </div>
        `;
        fireConfetti(['🎉','✨','🏆','🌟'], 40);
      } else {
        resultContent.innerHTML = `
          <div class="result-fail">
            <h2>Keep Trying!</h2>
            <p style="font-size:20px;margin:6px 0"><strong>${score}</strong> / ${TOTAL} — ${percent}%</p>
            <p>Practice and try again, ${currentUser.name} 💪</p>
          </div>
        `;
        fireConfetti(['✨','💪'], 18);
      }

      // actions
      const actions = document.createElement('div');
      actions.style.textAlign = 'center';
      actions.style.marginTop = '12px';
      actions.innerHTML = `
        <button id="retryBtn" class="btn btn-outline" style="margin-right:8px">Retry</button>
        <button id="homeBtn" class="btn btn-primary">Logout & Home</button>
      `;
      resultContent.appendChild(actions);

      $('#retryBtn').addEventListener('click', () => {
        // reset
        index = 0; answers = new Array(TOTAL).fill(null); timerSec = 180;
        resultCard.classList.add('d-none');
        $('#quizCard').classList.remove('d-none');
        $('#qCardBody').innerHTML = '';
        renderQuestion();
        startTimer();
      });

      $('#homeBtn').addEventListener('click', () => {
        localStorage.removeItem('PQ_currentUser');
        window.location.href = 'login.html';
      });

      // store history
      try{
        const hist = safeJSON(localStorage.getItem('PQ_history'), []);
        hist.unshift({ date: new Date().toISOString(), score, total: TOTAL, pass });
        localStorage.setItem('PQ_history', JSON.stringify(hist.slice(0,20)));
      }catch(e){}
    }

    function fireConfetti(emojis, count){
      confettiRoot.innerHTML = '';
      const width = window.innerWidth;
      for(let i=0;i<count;i++){
        const el = document.createElement('div');
        el.style.position = 'fixed';
        el.style.left = Math.random()*(width-30)+'px';
        el.style.top = '-30px';
        el.style.fontSize = (14+Math.random()*26) + 'px';
        el.style.pointerEvents = 'none';
        el.textContent = emojis[Math.floor(Math.random()*emojis.length)];
        confettiRoot.appendChild(el);
        const fallTime = 1800 + Math.random()*2200;
        el.animate([
          { transform: 'translateY(0) rotate(0deg)', opacity: 1 },
          { transform: `translateY(${window.innerHeight + 60}px) rotate(${Math.random()*720}deg)`, opacity: 0.8 }
        ], { duration: fallTime, easing: 'cubic-bezier(.17,.67,.13,1)', delay: Math.random()*300 });
        setTimeout(()=> el.remove(), 2500 + Math.random()*1000);
      }
    }

    // init
    renderQuestion();
    startTimer();
  }

  // run page
  document.addEventListener('DOMContentLoaded', () => {
    ensureUsersStore();
    handleSignup();
    handleLogin();
    loadQuizIfNeeded();
  });

})();
