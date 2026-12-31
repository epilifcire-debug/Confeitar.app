// Antes de desenhar: quem já entrou vê a abertura com a borboleta; visitante abre direto.
try { if (localStorage.getItem('avelu-conta')) document.documentElement.classList.add('logado'); } catch (e) { /* sem armazenamento */ }
