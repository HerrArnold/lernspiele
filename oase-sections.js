/* LernSafari Oase: drei übersichtliche Erlebnisbereiche. */
'use strict';
(()=>{
  const originalRender=renderDestination;
  const groups=[
    {title:'Schach',icon:'♟️',hint:'Lerne die Figuren und Regeln oder spiele gegen den Computer.',games:[
      {title:'Schach-Lexikon',file:'schach-lexikon.html',description:'Schachfiguren und Regeln entdecken',emoji:'📖'},
      {title:'Schach gegen den Computer',file:'schach-computer.html',description:'Eine eigene Schachpartie spielen',emoji:'♟️'}]},
    {title:'Knobelaufgaben',icon:'🧩',hint:'Rätsel lösen, Muster finden und konzentriert denken.',games:[
      {title:'Sudoku',file:'oase-sudoku.html',description:'45 geprüfte Sudokus: einfach, mittel und schwer',emoji:'🔢'},
      {title:'Buchstabensalat',file:'oase-buchstabensalat.html',description:'Vier Wortsuchrätsel mit über 60 Begriffen',emoji:'🔤'},
      {title:'Zahlen-Detektiv',file:'oase-zahlenmuster.html',description:'24 Zahlenmuster und Logikaufgaben',emoji:'🕵️'}]},
    {title:'Pokémon – Trainer-Arena',icon:'⚡',hint:'Fange Pokémon, lerne das Kartenspiel und spiele gegen den Computer.',pokemonArea:true,games:[
      {title:'Pokémon Catch',description:'Sammle Energien, fange Pokémon und gewinne die Partie.',image:'SSP057.webp'},
      {title:'Mein erstes Spiel',description:'Lerne mit einfachen Decks, wie das Pokémon-Kartenspiel funktioniert.',image:'MES Bisasam Starter.webp'},
      {title:'Pokémon TCG',description:'Das richtige Pokémon-Kartenspiel. Noch nicht verfügbar.',image:'TWM130.webp',coming:true}]},
    {title:'Kreativatelier',icon:'🎨',hint:'Malen, ausmalen und zeichnen – alles direkt am Computer.',games:[
      {title:'Mein Malatelier',file:'oase-zeichnen.html',description:'Freies Zeichnen mit Farben und Stiften',emoji:'🖌️'},
      {title:'Zeichenschule',file:'oase-abzeichnen.html',description:'Vier Vorlagen zum Nachzeichnen',emoji:'✏️'},
      {title:'Ausmalstudio',file:'oase-ausmalen.html',description:'Drei Ausmalbilder selbst gestalten',emoji:'🌈'}]}
  ];
  renderDestination=function(place){
    if(place?.id!=='oasis')return originalRender(place);
    const root=document.getElementById('destinationContent');
    root.innerHTML='<section class="integration-shell integration-area-oasis oase-home">'+
      '<div class="integration-trail"><span class="integration-pill is-current">Oase · Freiwillige Angebote</span></div>'+
      '<div class="oase-heading"><span aria-hidden="true">🏝️</span><div><span class="integration-kicker">LernSafari · Oase</span><h2>Spielen, knobeln & kreativ sein</h2><p>Suche dir ein Angebot aus. Du kannst jederzeit zurück in die Oase.</p></div></div>'+
      groups.map((group,g)=>{
        if(group.pokemonArea)return '<section class="oase-section oase-trainer-arena" style="background:linear-gradient(135deg,#244640,#101c24);border-color:#55736c;color:#edf5ef">'+
          '<div class="oase-group-head" style="border-color:#ffffff25"><span aria-hidden="true">'+group.icon+'</span><div><h3 style="color:#f6d77e">'+group.title+'</h3><p style="color:#d0e0da">'+group.hint+'</p></div></div>'+
          '<div class="oase-game-grid">'+group.games.map(game=>'<article style="display:flex;align-items:center;gap:14px;padding:14px;border:1px solid #ffffff30;border-radius:14px;background:#142b35;'+(game.coming?'opacity:.8':'')+'"><img loading="lazy" src="https://pokemon-tcg-dlv.pages.dev/public/cards/'+encodeURIComponent(game.image)+'" alt="" style="width:76px;max-width:32%;height:106px;object-fit:contain;flex-shrink:0" onerror="this.hidden=true"><div><strong style="display:block;color:#f6d77e;font-size:17px">'+game.title+'</strong><small style="display:block;color:#d0e0da;line-height:1.5;margin-top:6px">'+game.description+'</small></div></article>').join('')+'</div>'+
          '<p style="color:#d0e0da;margin:16px 0 10px">Melde dich dort mit deinem Lernsafari-Tierkonto an.</p><a href="https://pokemon-tcg-dlv.pages.dev/" target="_blank" rel="noopener noreferrer" style="display:inline-block;background:#f6d77e;color:#18252b;border-radius:10px;padding:12px 20px;font-weight:800;text-decoration:none">Zur Trainer-Arena ↗</a></section>';
        const isTeacher=state.role==='cloudflare-admin';
        return '<section class="oase-section'+(group.pokemonArea?' oase-pokemon':'')+'">'+
          (group.pokemonArea?'<img class="oase-pokemon-ball" src="original/assets/pokemon-pocket/safari-ball-scene.webp" alt="" onerror="this.hidden=true">':'')+
          '<div class="oase-group-head"><span aria-hidden="true">'+group.icon+'</span><div><h3>'+group.title+'</h3><p>'+group.hint+'</p></div></div>'+
          (group.pokemonArea?'<img class="oase-pokemon-logo" src="original/assets/pokemon-pocket/pokemon-safari-logo.webp" alt="Pokémon Safari" onerror="this.hidden=true">':'')+
          '<div class="oase-game-grid">'+group.games.map((game,i)=>game.adminOnly&&!isTeacher?'':'<button type="button" class="oase-card" data-oase-section="'+g+'" data-oase-game="'+i+'"><span class="oase-card-icon">'+game.emoji+'</span><span><strong>'+game.title+'</strong><small>'+game.description+'</small></span><span class="oase-arrow">›</span></button>').join('')+'</div></section>';
      }).join('')+'</section>';
    root.querySelectorAll('[data-oase-game]').forEach(button=>button.onclick=()=>{
      const group=groups[Number(button.dataset.oaseSection)],game=group?.games[Number(button.dataset.oaseGame)];if(!game)return;
      // Only the unfinished computer simulator is reserved for the Flamingo administrator.
      if(game.adminOnly&&state.role!=='cloudflare-admin')return;
      window.LernSafariTrackVisit?.('oasis',game.file.replace(/\.html$/,'')+(game.view?':'+game.view:''));
      safariGame=null;
      const relative='original/spiele/'+encodeURIComponent(game.file)+(game.view?'?view='+encodeURIComponent(game.view):'');
      originalFrame(relative,game.title,{areaId:'oasis',contextLabel:group.title});
    });
  };
})();