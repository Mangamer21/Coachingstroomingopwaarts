CREATE TABLE IF NOT EXISTS site_content (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  document TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT OR IGNORE INTO site_content (id, document) VALUES (
  1,
  '{"contact":{"email":"coachingstroomopwaarts@gmail.com","phone":"+32 (0)478410496","availability":"Ma–Za, 8:00–19:00"},"services":[{"id":"children","title":"Zwemles kinderen","description":"Spelenderwijs het water leren kennen. Veilig, stap voor stap en met veel plezier. Vanaf 4 jaar.","price":"Op aanvraag"},{"id":"adults","title":"Zwemles volwassenen","description":"Nooit te laat om te leren zwemmen. Discreet, efficiënt en volledig op jouw tempo.","price":"Op aanvraag"},{"id":"technique","title":"Techniektraining","description":"Wil je sneller en efficiënter zwemmen? Ik verfijn je slagen, draaien en push-offs.","price":"Op aanvraag"}],"photos":{"standing":"/photo-luca-standing.png","teaching":"/photo-luca-teaching.png"},"reviews":[{"name":"Sofie V.","subtitle":"Mama van Emma (6 jaar)","text":"Mijn dochter was doodsbang voor het water. Na 3 maanden bij Gian Luca zwemt ze als een vis! Zijn geduld en enthousiasme zijn ongelooflijk.","rating":5},{"name":"Mohamed A.","subtitle":"Volwassene leerling","text":"Als volwassene durfde ik al jaren niet te zwemmen. Gian Luca heeft mij stap voor stap geholpen. Na 2 maanden zwem ik zelfstandig 25m!","rating":5},{"name":"Laura D.","subtitle":"Mama van Tim & Lander","text":"Professioneel, vriendelijk en altijd positief. Mijn zonen gaan altijd met plezier naar de zwemles. Warm aanbevolen!","rating":5}]}'
);
