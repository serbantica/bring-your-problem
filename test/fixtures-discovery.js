// A reply for the meeting document, written by hand in the shape the model must return. It belongs
// to the recorded test talk go16 (an invented case). It shows the form, not what the model can do.
const a = (from, q, star = false) => ({ q, star, from });
export const reply = {
  language: 'ro', title: 'Citirea bonurilor fotografiate',
  aim: 'Aflăm dacă datele de pe bon se pot citi din pozele care vin azi și dacă verificarea lor îi ia contabilei mai puțin timp decât tastarea.',
  bring: 'câteva zeci de poze reale de bonuri, bune și proaste, împreună cu ce a tastat contabila pentru fiecare.',
  known: [
    { text: 'Vin 250 de bonuri pe zi.', quote: 'bonurile sunt 250 pe zi' },
    { text: 'Contabila tastează firma, data, totalul și TVA-ul, nu contul de cheltuială.', quote: 'Contabila tastează firma, data, totalul și TVA-ul, nu contul de cheltuială' },
    { text: 'Contabila vede poza lângă câmpuri și corectează.', quote: 'contabila vede poza lângă câmpuri și corectează' },
  ],
  today: [
    a('client', 'Cine trimite bonurile și cum ajung în aplicație?'),
    a('client', 'Ce face contabila când nu poate citi un bon?'),
    a('client', 'Ce trebuie să rămână neschimbat în felul în care lucrează azi?'),
  ],
  categories: [
    { name: 'Bonuri greu de citit', examples: 'șterse, îndoite, tăiate din poză', asks: [
      a('client', 'Ce nu se vede bine?', true), a('client', 'Cât de des apare?'), a('client', 'Cu ce se poate confunda valoarea citită greșit?'), a('client', 'Cine hotărăște valoarea corectă și după ce?'),
    ] },
    { name: 'Bonuri altfel decât cele obișnuite', examples: 'mai multe cote de TVA, bon lung, factură în loc de bon', asks: [
      a('client', 'Ce fel de document este?'), a('client', 'După ce îl recunoaște contabila?'), a('client', 'Ce trebuie tastat altfel?', true), a('public', 'Ce câmpuri sunt obligatorii pentru el?'),
    ] },
    { name: 'Bonuri care nu trebuie înregistrate', examples: 'dublate, fără legătură cu firma', asks: [
      a('client', 'De ce nu se înregistrează?'), a('client', 'Cum își dă seama contabila azi?'), a('client', 'Ce se întâmplă dacă trece neobservat?', true), a('client', 'Cine îl respinge?'),
    ] },
  ],
  inputs: [
    a('client', 'Avem voie să folosim poze reale pentru încercări și cine aprobă?', true),
    a('client', 'Se păstrează poza împreună cu datele tastate pentru ea?', true),
    a('public', 'Are aplicația o cale oficială prin care primește date din afară?'),
    a('firm', 'Ce calitate minimă a pozei am avut nevoie în proiecte asemănătoare?'),
  ],
  result: [
    a('client', 'Cât poate aștepta contabila până apar datele unui bon?'),
    a('client', 'Unde vrea să le vadă: în aplicația de facturi sau separat?', true),
    a('client', 'Ce vrea să vadă când programul nu este sigur?'),
  ],
  limits: [
    a('client', 'Din 100 de bonuri reale, la câte poate fi greșit un câmp fără ca programul să avertizeze?', true),
    a('client', 'Din 100 de bonuri citite corect, câte pot fi marcate degeaba „de verificat”?', true),
    a('client', 'Cât timp trebuie să câștige contabila într-o zi ca să merite?', true),
  ],
  proposal: 'Un program citește din poză firma, data, totalul și TVA-ul și le pune lângă poză. Contabila confirmă, corectează sau respinge fiecare bon, iar fără alegerea ei nu se salvează nimic.',
  flow: ['Poza bonului intră în program.', 'Programul citește câmpurile și lasă gol ce nu poate citi.', 'Bonurile cu ceva lipsă sunt marcate „de verificat”.', 'Contabila compară cu poza și hotărăște.', 'Se salvează doar ce a confirmat sau a corectat.'],
  not_proved: 'Citirea este simulată, deci demoul nu spune cât de bine se citesc bonurile voastre. Asta se află doar pe poze reale.',
  later: ['Alegerea contului de cheltuială', 'Trimiterea directă în contabilitate', 'Fișierele PDF'],
  practical: [
    { aspect: 'Pozele', settle: 'cine le face, cu ce telefon și ce spunem oamenilor ca să iasă citibile', from: 'client' },
    { aspect: 'Legătura cu aplicația', settle: 'dacă furnizorul permite import de date și în ce formă', from: 'public' },
    { aspect: 'Unde rulează citirea', settle: 'dacă pozele pot pleca la un serviciu din afară sau trebuie să rămână în firmă', from: 'client' },
    { aspect: 'Costul citirii', settle: 'prețul pentru un bon la volumul de azi, cu data la care a fost verificat', from: 'public' },
    { aspect: 'Timpul contabilei', settle: 'cine o înlocuiește cât participă la încercări', from: 'client' },
    { aspect: 'Date personale', settle: 'ce apare pe bonuri despre oameni și cât timp se păstrează pozele', from: 'public' },
  ],
  test: 'Înainte de a construi, luați câteva zeci de poze reale și dați-le cuiva care nu știe ce s-a tastat, să scrie câmpurile. Dacă nici un om nu le poate citi din poză, trebuie schimbat întâi felul în care se fac pozele.',
  open: [{ n: 1, from: 'public', who: 'furnizorul aplicației' }, { n: 2, from: 'client', who: 'contabila' }, { n: 3, from: 'client', who: 'contabila' }, { n: 4, from: 'client', who: 'contabila' }],
};
