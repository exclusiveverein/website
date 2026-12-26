-- Decknamen-Bots geben öfter Hinweise für mehrere Wörter: breitere Oberbegriffe (gleich wie src/lib/decknamen-begriffe.ts),
-- Mittel nimmt den Begriff mit den meisten eigenen Wörtern, Schwer ab drei eigenen auch mit einem gegnerischen Wort darunter. Nie mit Kater.
delete from privat.dn_begriffe;
insert into privat.dn_begriffe (begriff, woerter) values
  ('Bauernhof', array['Kuh', 'Huhn', 'Hahn', 'Pferd', 'Esel', 'Ziege', 'Gans', 'Ente', 'Stall', 'Heu', 'Bauer', 'Hof', 'Feld', 'Sense', 'Mühle', 'Sattel', 'Milch', 'Hund', 'Land', 'Dorf']),
  ('Ozean', array['Meer', 'Wal', 'Hai', 'Welle', 'Fisch', 'Krabbe', 'Muschel', 'Robbe', 'Taucher', 'Insel', 'Strand', 'Schiff', 'Anker', 'Flut', 'Salz', 'Sand', 'Leuchtturm']),
  ('Schifffahrt', array['Schiff', 'Boot', 'Anker', 'Segel', 'Mast', 'Ruder', 'Kapitän', 'Matrose', 'Hafen', 'Leuchtturm', 'Kompass', 'Kanu', 'Gondel', 'Pirat', 'Kai', 'Kanal', 'Seil', 'Knoten']),
  ('Förster', array['Baum', 'Tanne', 'Laub', 'Blatt', 'Pilz', 'Hirsch', 'Reh', 'Fuchs', 'Eule', 'Igel', 'Jäger', 'Holz', 'Stamm', 'Wald', 'Hütte', 'Harz']),
  ('Insekt', array['Biene', 'Wespe', 'Fliege', 'Käfer', 'Raupe', 'Spinne', 'Honig', 'Netz']),
  ('Gefieder', array['Vogel', 'Taube', 'Schwan', 'Eule', 'Papagei', 'Pinguin', 'Gans', 'Ente', 'Huhn', 'Hahn', 'Nest', 'Feder', 'Flügel', 'Daune']),
  ('Safari', array['Löwe', 'Elefant', 'Tiger', 'Zebra', 'Krokodil', 'Wüste', 'Kamera']),
  ('Haustier', array['Hund', 'Katze', 'Maus', 'Hase', 'Papagei', 'Fisch', 'Igel']),
  ('Reptil', array['Schlange', 'Krokodil', 'Drache', 'Frosch']),
  ('Märchen', array['Fee', 'Hexe', 'Zwerg', 'Riese', 'Drache', 'Prinz', 'Krone', 'Schloss', 'Kobold', 'Zauberer', 'Frosch', 'Burg', 'Turm', 'Apfel', 'Spiegel', 'Rose', 'Brunnen', 'Gold', 'Schatz', 'Ritter']),
  ('Grusel', array['Geist', 'Vampir', 'Mumie', 'Skelett', 'Gruft', 'Hexe', 'Spinne', 'Schatten', 'Keller', 'Maske', 'Kerze', 'Nebel', 'Moor', 'Kreuz']),
  ('Mittelalter', array['Ritter', 'Burg', 'Schwert', 'Lanze', 'Helm', 'Schild', 'Krone', 'Prinz', 'Turm', 'Fackel', 'Mauer', 'Bogen', 'Palast', 'Drache', 'Orden', 'Fahne', 'Klinge', 'Tor', 'Schloss']),
  ('Waffe', array['Schwert', 'Lanze', 'Kanone', 'Pistole', 'Bogen', 'Messer', 'Bombe', 'Panzer', 'Klinge', 'Rakete', 'Sense']),
  ('Kochen', array['Topf', 'Pfanne', 'Löffel', 'Gabel', 'Messer', 'Teller', 'Tasse', 'Ofen', 'Koch', 'Küche', 'Sieb', 'Suppe', 'Mehl', 'Salz', 'Pfeffer', 'Zwiebel', 'Grill', 'Deckel', 'Kuchen', 'Reis']),
  ('Frühstück', array['Kaffee', 'Brot', 'Butter', 'Honig', 'Milch', 'Käse', 'Wurst', 'Tasse', 'Saft', 'Zucker', 'Brezel', 'Teller', 'Keks']),
  ('Backen', array['Mehl', 'Zucker', 'Butter', 'Ofen', 'Kuchen', 'Torte', 'Keks', 'Brot', 'Brezel']),
  ('Obst', array['Apfel', 'Birne', 'Banane', 'Nuss', 'Saft', 'Korb']),
  ('Getränk', array['Bier', 'Kaffee', 'Milch', 'Saft', 'Limo', 'Glas', 'Flasche', 'Tasse', 'Becher', 'Krug', 'Fass', 'Korken', 'Dose']),
  ('Party', array['Bier', 'Limo', 'Ballon', 'Popcorn', 'Torte', 'Kerze', 'Maske', 'Becher', 'Fass', 'Grill', 'Band', 'Bühne', 'Radio', 'Mikrofon']),
  ('Feuerwerk', array['Rakete', 'Funke', 'Flamme', 'Feuer', 'Himmel', 'Stern', 'Bombe', 'Licht']),
  ('Winter', array['Schnee', 'Eis', 'Iglu', 'Pinguin', 'Schal', 'Mantel', 'Stiefel', 'Lawine', 'Tanne', 'Ofen', 'Decke', 'Wolle', 'Pol']),
  ('Sommer', array['Sonne', 'Strand', 'Eis', 'Sand', 'See', 'Grill', 'Zelt', 'Schirm', 'Welle', 'Limo', 'Wiese']),
  ('Wetter', array['Regen', 'Wind', 'Sturm', 'Gewitter', 'Blitz', 'Wolke', 'Nebel', 'Schnee', 'Sonne', 'Schirm', 'Flut', 'Himmel']),
  ('Camping', array['Zelt', 'Grill', 'Rucksack', 'Feuer', 'Lager', 'Kompass', 'See', 'Wald', 'Hütte', 'Wiese', 'Lampe', 'Seil', 'Kanu', 'Angel']),
  ('Gärtner', array['Blume', 'Rose', 'Gras', 'Hecke', 'Baum', 'Zaun', 'Wiese', 'Erde', 'Schere', 'Klee', 'Teich', 'Wurm', 'Schnecke', 'Laub', 'Gurke', 'Garten']),
  ('Pflanze', array['Blume', 'Rose', 'Baum', 'Tanne', 'Gras', 'Klee', 'Kaktus', 'Blatt', 'Laub', 'Stamm', 'Hecke']),
  ('Wasser', array['Meer', 'See', 'Fluss', 'Bach', 'Teich', 'Brunnen', 'Quelle', 'Regen', 'Welle', 'Flut', 'Dusche', 'Wanne', 'Eimer', 'Bad', 'Ufer', 'Kanal', 'Schwamm', 'Taucher']),
  ('Gebirge', array['Berg', 'Gipfel', 'Tal', 'Höhle', 'Klippe', 'Lawine', 'Seil', 'Stein', 'Vulkan', 'Hütte', 'Gondel', 'Rucksack', 'Echo', 'Harz']),
  ('Ägypten', array['Pyramide', 'Mumie', 'Tempel', 'Wüste', 'Gold', 'Gruft', 'Schlange', 'Sand', 'Oase', 'Schatz']),
  ('Weltall', array['Planet', 'Stern', 'Mond', 'Sonne', 'Komet', 'Rakete', 'Satellit', 'Ufo', 'Erde', 'Himmel', 'Welt']),
  ('Wohnung', array['Bett', 'Tisch', 'Stuhl', 'Sofa', 'Sessel', 'Schrank', 'Lampe', 'Teppich', 'Fenster', 'Wand', 'Dach', 'Treppe', 'Keller', 'Kissen', 'Decke', 'Spiegel', 'Boden', 'Fernseher']),
  ('Möbel', array['Bett', 'Tisch', 'Stuhl', 'Sofa', 'Sessel', 'Schrank', 'Wiege', 'Bank']),
  ('Schlafen', array['Bett', 'Kissen', 'Decke', 'Traum', 'Wiege', 'Mond', 'Wecker', 'Sofa', 'Daune']),
  ('Badezimmer', array['Dusche', 'Wanne', 'Seife', 'Schaum', 'Spiegel', 'Bad', 'Kamm', 'Föhn', 'Zahn', 'Schwamm', 'Tuch', 'Watte', 'Blase']),
  ('Kleidung', array['Hose', 'Hemd', 'Jacke', 'Mantel', 'Rock', 'Schal', 'Socke', 'Schuh', 'Stiefel', 'Hut', 'Gürtel', 'Knopf', 'Zylinder']),
  ('Werkzeug', array['Hammer', 'Zange', 'Schraube', 'Nagel', 'Schere', 'Leiter', 'Haken', 'Kitt', 'Draht', 'Pinsel', 'Besen', 'Eimer']),
  ('Baustelle', array['Kran', 'Bagger', 'Ziegel', 'Mauer', 'Helm', 'Leiter', 'Laster', 'Zaun', 'Sand', 'Schraube', 'Hammer', 'Brett', 'Stein', 'Kabel']),
  ('Fahrzeug', array['Auto', 'Bus', 'Zug', 'Laster', 'Rad', 'Wagen', 'Schiff', 'Boot', 'Rakete', 'Panzer', 'Bagger', 'Kran', 'Gondel', 'Kanu', 'Motor', 'Reifen']),
  ('Verkehr', array['Ampel', 'Straße', 'Auto', 'Bus', 'Kurve', 'Tunnel', 'Brücke', 'Laster', 'Rad', 'Reifen', 'Linie', 'Zug']),
  ('Fliegen', array['Flügel', 'Vogel', 'Pilot', 'Ballon', 'Fallschirm', 'Rakete', 'Feder', 'Drache', 'Wolke', 'Luft', 'Fliege', 'Taube', 'Ufo', 'Himmel', 'Wind']),
  ('Reise', array['Koffer', 'Pass', 'Karte', 'Atlas', 'Hotel', 'Zug', 'Rucksack', 'Kompass', 'Zoll', 'Insel', 'Strand', 'Kamera']),
  ('Reichtum', array['Gold', 'Geld', 'Münze', 'Schatz', 'Diamant', 'Kasse', 'Bank', 'Safe', 'Krone', 'Palast', 'Ring']),
  ('Schmuck', array['Ring', 'Kette', 'Diamant', 'Gold', 'Krone', 'Medaille', 'Orden']),
  ('Einkaufen', array['Markt', 'Kasse', 'Korb', 'Tasche', 'Geld', 'Münze', 'Sack', 'Waage', 'Paket', 'Wagen', 'Zettel']),
  ('Briefträger', array['Brief', 'Paket', 'Post', 'Stempel', 'Zettel', 'Karte', 'Tasche']),
  ('Unterricht', array['Tafel', 'Heft', 'Buch', 'Stift', 'Schule', 'Papier', 'Tinte', 'Atlas', 'Note', 'Linie', 'Zettel']),
  ('Technik', array['Kabel', 'Akku', 'Batterie', 'Strom', 'Motor', 'Roboter', 'Handy', 'Radio', 'Fernseher', 'Kamera', 'Mikrofon', 'Satellit', 'Magnet', 'Draht', 'Labor', 'Alarm', 'Wecker']),
  ('Elektrik', array['Strom', 'Kabel', 'Draht', 'Batterie', 'Akku', 'Blitz', 'Lampe', 'Funke', 'Magnet', 'Motor']),
  ('Musik', array['Band', 'Note', 'Chor', 'Orgel', 'Klavier', 'Flöte', 'Harfe', 'Gitarre', 'Trommel', 'Trompete', 'Horn', 'Oper', 'Bühne', 'Mikrofon', 'Radio', 'Album', 'Platte', 'Echo', 'Glocke', 'Pfeife']),
  ('Schauspiel', array['Theater', 'Bühne', 'Maske', 'Oper', 'Clown', 'Kino', 'Film', 'Rolle', 'Puppe', 'Zirkus']),
  ('Manege', array['Zirkus', 'Clown', 'Löwe', 'Elefant', 'Zebra', 'Zauberer', 'Seil', 'Karussell', 'Popcorn', 'Zelt', 'Tiger', 'Joker']),
  ('Jahrmarkt', array['Karussell', 'Popcorn', 'Ballon', 'Riese', 'Bier', 'Wurst', 'Brezel', 'Gondel']),
  ('Sport', array['Ball', 'Tor', 'Netz', 'Pokal', 'Medaille', 'Marathon', 'Boxer', 'Rad', 'Ring', 'Kegel', 'Platz', 'Pass', 'Kurve']),
  ('Fußball', array['Ball', 'Tor', 'Netz', 'Platz', 'Pass', 'Pokal', 'Schuh', 'Kurve', 'Fahne']),
  ('Olympia', array['Medaille', 'Gold', 'Fackel', 'Ring', 'Marathon', 'Pokal', 'Flagge', 'Kranz']),
  ('Körper', array['Kopf', 'Hand', 'Auge', 'Ohr', 'Nase', 'Mund', 'Zahn', 'Zunge', 'Hals', 'Herz', 'Haut', 'Rücken', 'Daumen', 'Bart', 'Skelett']),
  ('Gesicht', array['Auge', 'Ohr', 'Nase', 'Mund', 'Zahn', 'Zunge', 'Bart', 'Brille', 'Maske', 'Haut']),
  ('Krankenhaus', array['Arzt', 'Spritze', 'Pflaster', 'Labor', 'Herz', 'Maske', 'Bett', 'Zahn', 'Watte']),
  ('Brand', array['Feuer', 'Flamme', 'Funke', 'Fackel', 'Kerze', 'Kohle', 'Ofen', 'Grill', 'Vulkan', 'Feuerwehr', 'Alarm', 'Holz', 'Öl']),
  ('Leuchten', array['Licht', 'Lampe', 'Kerze', 'Sonne', 'Stern', 'Mond', 'Fackel', 'Leuchtturm', 'Blitz', 'Funke', 'Ampel', 'Spiegel', 'Flamme']),
  ('Detektiv', array['Lupe', 'Spion', 'Schatten', 'Maske', 'Safe', 'Schlüssel', 'Hut', 'Mantel', 'Pfeife']),
  ('Seeräuber', array['Pirat', 'Schatz', 'Schiff', 'Kanone', 'Karte', 'Insel', 'Gold', 'Papagei', 'Anker', 'Fahne', 'Flagge', 'Kapitän', 'Fass', 'Haken', 'Kiste']),
  ('Zauberei', array['Zauberer', 'Hexe', 'Stab', 'Hut', 'Zylinder', 'Karte', 'Fee', 'Kobold', 'Besen', 'Kugel', 'Spiegel']),
  ('Gottesdienst', array['Kirche', 'Orgel', 'Glocke', 'Chor', 'Kreuz', 'Kerze', 'Turm', 'Tempel']),
  ('Gebäude', array['Haus', 'Hütte', 'Turm', 'Burg', 'Schloss', 'Palast', 'Tempel', 'Kirche', 'Hotel', 'Fabrik', 'Schule', 'Kino', 'Theater', 'Iglu', 'Mühle', 'Leuchtturm', 'Pyramide', 'Stall']),
  ('Metropole', array['Stadt', 'Straße', 'Platz', 'Markt', 'Park', 'Bus', 'Ampel', 'Hotel', 'Kino', 'Bank', 'Post', 'Turm', 'Brücke', 'Tunnel']),
  ('Strömung', array['Fluss', 'Bach', 'Strom', 'Ufer', 'Brücke', 'Kanal', 'Welle', 'Quelle', 'Mühle', 'Ruder', 'Kanu']),
  ('Metall', array['Gold', 'Rost', 'Draht', 'Nagel', 'Schraube', 'Kette', 'Münze', 'Magnet', 'Helm', 'Messer', 'Klinge', 'Panzer', 'Kanone', 'Glocke', 'Medaille', 'Dose']),
  ('Zerbrechlich', array['Glas', 'Spiegel', 'Fenster', 'Flasche', 'Brille', 'Lupe', 'Tasse', 'Teller', 'Lampe']),
  ('Schreiner', array['Holz', 'Brett', 'Stamm', 'Tisch', 'Stuhl', 'Schrank', 'Leiter', 'Kiste', 'Rahmen', 'Nagel', 'Hammer', 'Fass']),
  ('Schreibwaren', array['Papier', 'Heft', 'Stift', 'Tinte', 'Zettel', 'Brief', 'Karte', 'Buch', 'Album', 'Stempel']),
  ('Maler', array['Pinsel', 'Rahmen', 'Kunst', 'Tinte', 'Papier', 'Stift', 'Leiter', 'Eimer']),
  ('Hollywood', array['Film', 'Kino', 'Kamera', 'Stern', 'Popcorn', 'Held', 'Rolle', 'Bühne']),
  ('Rund', array['Ball', 'Kugel', 'Kreis', 'Ring', 'Rad', 'Reifen', 'Münze', 'Teller', 'Mond', 'Sonne', 'Planet', 'Kranz', 'Uhr', 'Knopf', 'Erde']),
  ('Spitz', array['Nadel', 'Messer', 'Schwert', 'Lanze', 'Klinge', 'Nagel', 'Stift', 'Spritze', 'Zahn', 'Horn', 'Gipfel', 'Pyramide', 'Kaktus', 'Igel', 'Schere', 'Gabel', 'Turm', 'Tanne']),
  ('Weich', array['Kissen', 'Watte', 'Wolle', 'Daune', 'Feder', 'Decke', 'Schwamm', 'Teppich', 'Sofa', 'Schaum', 'Butter']),
  ('Naschen', array['Zucker', 'Honig', 'Keks', 'Torte', 'Kuchen', 'Eis', 'Popcorn', 'Limo']),
  ('Notfall', array['Feuerwehr', 'Alarm', 'Leiter', 'Feuer', 'Flamme', 'Helm', 'Arzt', 'Spritze', 'Pflaster', 'Lawine', 'Flut']),
  ('Gefahr', array['Gift', 'Bombe', 'Falle', 'Lawine', 'Vulkan', 'Hai', 'Krokodil', 'Schlange', 'Klippe', 'Sturm', 'Blitz', 'Feuer', 'Flut', 'Mine', 'Pistole']),
  ('Bergbau', array['Mine', 'Kohle', 'Höhle', 'Tunnel', 'Keller', 'Gruft', 'Lager', 'Helm', 'Lampe', 'Gold', 'Stein', 'Diamant']),
  ('Sicherheit', array['Schloss', 'Schlüssel', 'Safe', 'Alarm', 'Zaun', 'Mauer', 'Tor', 'Kette', 'Helm']),
  ('Nacht', array['Mond', 'Stern', 'Eule', 'Traum', 'Schatten', 'Kerze', 'Bett', 'Vampir', 'Nebel', 'Geist']),
  ('Angeln', array['Angel', 'Fisch', 'Haken', 'Wurm', 'See', 'Teich', 'Boot', 'Netz', 'Ufer', 'Fluss']),
  ('Weihnachten', array['Tanne', 'Stern', 'Kerze', 'Glocke', 'Schnee', 'Paket', 'Kranz', 'Keks', 'Socke']),
  ('Arktis', array['Pol', 'Eis', 'Iglu', 'Pinguin', 'Robbe', 'Bär', 'Schnee', 'Wal']),
  ('Cowboy', array['Lasso', 'Pistole', 'Pferd', 'Sattel', 'Hut', 'Stiefel', 'Kaktus', 'Wüste', 'Gold', 'Kuh', 'Zug', 'Stern']),
  ('Brettspiel', array['Schach', 'Dame', 'Turm', 'Brett', 'Bauer', 'Feld', 'Kegel']),
  ('Kartenspiel', array['Karte', 'Joker', 'Dame', 'Herz', 'Kreuz']),
  ('Liebe', array['Herz', 'Rose', 'Ring', 'Brief', 'Kerze', 'Schatz', 'Traum']),
  ('Hochzeit', array['Ring', 'Torte', 'Kirche', 'Kranz', 'Rose', 'Glocke', 'Dame', 'Prinz']),
  ('Geburtstag', array['Torte', 'Kerze', 'Kuchen', 'Paket', 'Ballon', 'Karte', 'Krone']),
  ('Urlaub', array['Strand', 'Sand', 'Sonne', 'Meer', 'Hotel', 'Koffer', 'Insel', 'Schirm', 'Welle', 'Muschel', 'Eis', 'Kamera', 'Pass', 'Oase']),
  ('Werkstatt', array['Motor', 'Reifen', 'Öl', 'Tank', 'Auto', 'Schraube', 'Zange', 'Hammer', 'Rost', 'Kabel', 'Batterie']),
  ('Krieg', array['Panzer', 'Kanone', 'Bombe', 'Pistole', 'Helm', 'Schwert', 'Mine', 'Orden', 'Medaille', 'Flagge', 'Fahne', 'Schild', 'Spion']),
  ('Wissenschaft', array['Labor', 'Lupe', 'Magnet', 'Atlas', 'Planet', 'Satellit', 'Roboter', 'Rakete', 'Skelett', 'Mammut']),
  ('Museum', array['Skelett', 'Mammut', 'Mumie', 'Kunst', 'Rahmen', 'Pyramide', 'Helm', 'Münze', 'Krone']),
  ('Restaurant', array['Koch', 'Teller', 'Gabel', 'Messer', 'Löffel', 'Tisch', 'Suppe', 'Glas', 'Kerze', 'Tuch']),
  ('Ernte', array['Feld', 'Sense', 'Mehl', 'Mühle', 'Heu', 'Apfel', 'Korb', 'Bauer']),
  ('Schatzsuche', array['Schatz', 'Karte', 'Kompass', 'Gold', 'Kiste', 'Insel', 'Pirat', 'Höhle', 'Münze', 'Diamant']),
  ('Navigation', array['Kompass', 'Karte', 'Atlas', 'Stern', 'Pol', 'Leuchtturm', 'Satellit']),
  ('Friseur', array['Kamm', 'Schere', 'Föhn', 'Spiegel', 'Bart', 'Schaum', 'Stuhl', 'Pinsel']),
  ('Nähen', array['Nadel', 'Faden', 'Knopf', 'Schere', 'Wolle', 'Tuch', 'Socke']),
  ('Schmied', array['Hammer', 'Feuer', 'Klinge', 'Schwert', 'Pferd', 'Kohle', 'Funke', 'Kette', 'Helm']),
  ('Fallen', array['Falle', 'Netz', 'Haken', 'Lasso', 'Käfer', 'Maus', 'Spinne']),
  ('Stoff', array['Tuch', 'Wolle', 'Leder', 'Decke', 'Teppich', 'Schal', 'Faden', 'Watte', 'Segel', 'Fahne']),
  ('Behälter', array['Kiste', 'Sack', 'Korb', 'Eimer', 'Fass', 'Dose', 'Tasche', 'Koffer', 'Topf', 'Krug', 'Flasche', 'Becher', 'Wanne', 'Safe', 'Rucksack', 'Paket']),
  ('Siedlung', array['Dorf', 'Stadt', 'Land', 'Hof', 'Burg', 'Hütte', 'Iglu']),
  ('Putzen', array['Fleck', 'Seife', 'Schwamm', 'Besen', 'Eimer', 'Tuch', 'Schaum', 'Blase']),
  ('Geometrie', array['Form', 'Kreis', 'Linie', 'Kurve', 'Rand', 'Pyramide', 'Kugel', 'Kreuz']),
  ('Zufall', array['Glück', 'Joker', 'Karte', 'Klee', 'Münze', 'Kugel']),
  ('Zeitung', array['Presse', 'Papier', 'Tinte', 'Brief', 'Post']),
  ('Wandern', array['Stock', 'Stiefel', 'Rucksack', 'Berg', 'Gipfel', 'Karte', 'Kompass', 'Hütte']),
  ('Klebstoff', array['Harz', 'Kitt', 'Pflaster', 'Honig']),
  ('Zeitmesser', array['Uhr', 'Wecker', 'Sand', 'Glocke']),
  ('Tier', array['Kuh', 'Huhn', 'Hahn', 'Pferd', 'Esel', 'Ziege', 'Gans', 'Ente', 'Hund', 'Wal', 'Hai', 'Fisch', 'Krabbe', 'Muschel', 'Robbe', 'Hirsch', 'Reh', 'Fuchs', 'Eule', 'Igel', 'Biene', 'Wespe', 'Fliege', 'Käfer', 'Raupe', 'Spinne', 'Vogel', 'Taube', 'Schwan', 'Papagei', 'Pinguin', 'Löwe', 'Elefant', 'Tiger', 'Zebra', 'Krokodil', 'Katze', 'Maus', 'Hase', 'Schlange', 'Frosch', 'Wurm', 'Schnecke', 'Bär', 'Mammut']),
  ('Essen', array['Brot', 'Butter', 'Honig', 'Milch', 'Käse', 'Wurst', 'Kuchen', 'Torte', 'Keks', 'Brezel', 'Suppe', 'Mehl', 'Zucker', 'Salz', 'Pfeffer', 'Zwiebel', 'Gurke', 'Reis', 'Apfel', 'Birne', 'Banane', 'Nuss', 'Pilz', 'Popcorn', 'Eis']),
  ('Natur', array['Baum', 'Blume', 'Gras', 'Wald', 'Berg', 'See', 'Fluss', 'Bach', 'Meer', 'Wiese', 'Stein', 'Erde', 'Sonne', 'Mond', 'Stern', 'Wolke', 'Regen', 'Wind', 'Schnee', 'Blatt', 'Laub', 'Tal', 'Höhle', 'Quelle', 'Klee', 'Tanne', 'Teich', 'Vulkan']),
  ('Haushalt', array['Topf', 'Pfanne', 'Löffel', 'Gabel', 'Messer', 'Teller', 'Tasse', 'Besen', 'Eimer', 'Schwamm', 'Seife', 'Lampe', 'Kissen', 'Decke', 'Teppich', 'Spiegel', 'Schere', 'Kerze', 'Wecker', 'Uhr', 'Sieb', 'Deckel', 'Schrank', 'Sofa', 'Bett', 'Tisch', 'Stuhl']),
  ('Beruf', array['Arzt', 'Koch', 'Bauer', 'Jäger', 'Pilot', 'Kapitän', 'Matrose', 'Taucher', 'Boxer', 'Clown', 'Zauberer', 'Spion', 'Pirat', 'Ritter', 'Prinz']),
  ('Fantasy', array['Drache', 'Fee', 'Hexe', 'Zwerg', 'Riese', 'Kobold', 'Zauberer', 'Geist', 'Vampir', 'Ufo', 'Mumie', 'Skelett', 'Schatz', 'Burg', 'Schloss', 'Krone', 'Stab']),
  ('Klein', array['Maus', 'Knopf', 'Nadel', 'Ring', 'Münze', 'Biene', 'Fliege', 'Käfer', 'Wurm', 'Schnecke', 'Nuss', 'Keks', 'Kitt', 'Nagel', 'Schraube']),
  ('Riesig', array['Wal', 'Elefant', 'Riese', 'Berg', 'Turm', 'Mammut', 'Schiff', 'Kran', 'Palast', 'Pyramide', 'Vulkan', 'Planet', 'Sonne', 'Bagger', 'Panzer']),
  ('Gelb', array['Sonne', 'Banane', 'Gold', 'Käse', 'Biene', 'Honig', 'Stern', 'Ente']),
  ('Grün', array['Gras', 'Frosch', 'Gurke', 'Klee', 'Tanne', 'Blatt', 'Wiese', 'Krokodil', 'Raupe', 'Kaktus', 'Hecke', 'Laub']),
  ('Weiß', array['Schnee', 'Milch', 'Wolke', 'Schwan', 'Zahn', 'Watte', 'Salz', 'Zucker', 'Mehl', 'Eis', 'Geist', 'Papier', 'Seife', 'Schaum']),
  ('Schwarz', array['Kohle', 'Tinte', 'Schatten', 'Pirat', 'Reifen', 'Spinne']),
  ('Laut', array['Glocke', 'Trommel', 'Trompete', 'Alarm', 'Gewitter', 'Bombe', 'Echo', 'Pfeife', 'Hahn', 'Kanone', 'Wecker', 'Sturm', 'Horn', 'Rakete', 'Bagger']),
  ('Rasen', array['Ball', 'Tor', 'Gras', 'Wiese', 'Platz', 'Netz']),
  ('Kälte', array['Schnee', 'Eis', 'Iglu', 'Pinguin', 'Pol', 'Lawine', 'Robbe', 'Bär', 'Wal', 'Schal', 'Mantel']),
  ('Hitze', array['Sonne', 'Feuer', 'Flamme', 'Wüste', 'Vulkan', 'Ofen', 'Grill', 'Kaktus', 'Oase', 'Sand', 'Funke', 'Kohle']),
  ('Glanz', array['Gold', 'Diamant', 'Spiegel', 'Ring', 'Krone', 'Stern', 'Medaille', 'Münze', 'Pokal', 'Glas']),
  ('Fest', array['Torte', 'Kerze', 'Ballon', 'Paket', 'Karte', 'Band', 'Bühne', 'Krone', 'Kranz', 'Glocke']);

create or replace function public.dn_bot_hinweis(raum text, team text, stufe text) returns jsonb language plpgsql security definer set search_path to '' as $$
declare r privat.dn_runde; gegner text; zustand text; b text; n int; hinweis jsonb; benutzt jsonb;
begin
  if not public.ist_mitglied() then return jsonb_build_object('ok',false,'fehler','Nur für Mitglieder'); end if;
  if dn_bot_hinweis.team not in ('rot','blau') then return jsonb_build_object('ok',false,'fehler','Team ungültig'); end if;
  select * into r from privat.dn_runde x where x.raum = dn_bot_hinweis.raum for update;
  if not found then return jsonb_build_object('ok',false,'fehler','Keine Runde'); end if;
  if r.woerter is null then return jsonb_build_object('ok',false,'fehler','Runde ohne Wörter'); end if;
  if r.spione[case when dn_bot_hinweis.team = 'rot' then 1 else 2 end] is not null then return jsonb_build_object('ok',false,'fehler','Dieses Team gibt seine Hinweise selbst'); end if;
  zustand := dn_bot_hinweis.team || ':' || array_to_string(r.aufgedeckt, ',');
  if r.bot_cache->>'zustand' = zustand then return jsonb_build_object('ok', true) || (r.bot_cache->'hinweis'); end if;
  benutzt := coalesce(r.bot_cache->'benutzt', '[]'::jsonb);
  gegner := case when dn_bot_hinweis.team = 'rot' then 'blau' else 'rot' end;
  for b, n in
    with offen as (select r.woerter[k] wort, r.karte[k] farbe from generate_series(1, 25) k where not r.aufgedeckt[k]),
    tags as (
      select g.begriff, x.wort from privat.dn_begriffe g, unnest(g.woerter) x(wort)
      union select e.key, jsonb_array_elements_text(e.value) from privat.inhalte i, jsonb_each(coalesce(i.daten->'begriffe', '{}'::jsonb)) e where i.schluessel = 'woerter_extra' and jsonb_typeof(e.value) = 'array'),
    zaehl as (
      select t.begriff, count(*) filter (where o.farbe = dn_bot_hinweis.team) eigen, count(*) filter (where o.farbe = gegner) fremd,
        count(*) filter (where o.farbe = 'neutral') neutral, count(*) filter (where o.farbe = 'kater') kater
      from tags t join offen o on privat.dn_norm(o.wort) = privat.dn_norm(t.wort) group by t.begriff),
    erlaubt as (
      select z.*, (benutzt ? z.begriff) alt from zaehl z where z.kater = 0 and z.eigen >= 1
        and not exists (select 1 from offen o where privat.dn_konflikt(z.begriff, o.wort))),
    -- Schwer nimmt ab drei eigenen Wörtern auch ein gegnerisches in Kauf, Mittel keins, Leicht achtet nicht darauf
    sicher as (select * from erlaubt where fremd = 0 or dn_bot_hinweis.stufe = 'leicht' or (dn_bot_hinweis.stufe = 'schwer' and fremd = 1 and eigen >= 3)),
    wahl as (select * from sicher union all select * from erlaubt where not exists (select 1 from sicher)),
    m as (select 1)
    select w.begriff, least(w.eigen, 9)::int from wahl w, m
    order by w.alt,
      case dn_bot_hinweis.stufe when 'leicht' then 0 when 'mittel' then w.eigen * 10 - w.neutral * 3 else w.eigen * 10 - w.fremd * 8 - w.neutral * 3 end desc,
      random()
    limit 1
  loop hinweis := jsonb_build_object('wort', b, 'zahl', n); end loop;
  if hinweis is null then
    select jsonb_build_object('wort', f, 'zahl', 1) into hinweis from unnest(array['Rätsel', 'Bauchgefühl', 'Zufallstreffer', 'Geheimnis']) f
    where not exists (select 1 from generate_series(1, 25) k where not r.aufgedeckt[k] and privat.dn_konflikt(f, r.woerter[k])) limit 1;
  end if;
  update privat.dn_runde x set bot_cache = jsonb_build_object('zustand', zustand, 'hinweis', hinweis, 'benutzt', benutzt || jsonb_build_array(hinweis->>'wort')) where x.raum = dn_bot_hinweis.raum;
  return jsonb_build_object('ok', true) || hinweis;
end $$;
revoke all on function public.dn_bot_hinweis(text, text, text) from public, anon;
grant execute on function public.dn_bot_hinweis(text, text, text) to authenticated;
