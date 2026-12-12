// Seed data: WWE 2K26 roster sorted by brand.
// Source: GamesRadar+ "Full WWE 2K26 roster guide ... sorted by brand" (updated 3 March 2026)
// https://www.gamesradar.com/games/wwe-2k/wwe-2k26-roster/
// Alternate attires/variants and managers are omitted. Everything is editable in the app.
export const SEED_SOURCE = 'GamesRadar+ (3.03.2026): gamesradar.com/games/wwe-2k/wwe-2k26-roster/';

export const ROSTER = {
  raw: {
    m: ['Adam Pearce','Akira Tozawa','Austin Theory','Brock Lesnar','Bron Breakker','Bronson Reed','Brutus Creed','Chad Gable','CM Punk','Cruz Del Toro','Dominik Mysterio','Dragon Lee','El Grande Americano','Erik','Finn Balor','Grayson Waller','Gunther','Ivar','JD McDonagh',"Je'Von Evans",'Jey Uso','Jimmy Uso','Joaquin Wilde','Kofi Kingston','LA Knight','Logan Paul','Ludwig Kaiser','Oba Femi','Otis','Penta','Pete Dunne','Rey Mysterio','Rusev','Seth Rollins','Sheamus','Tyler Bate','Xavier Woods'],
    f: ['AJ Lee','Asuka','Bayley','Becky Lynch','Ivy Nile','Iyo Sky','Kairi Sane','Liv Morgan','Lyra Valkyria','Maxxine Dupri','Naomi','Natalya','Nikki Bella','Raquel Rodriguez','Rhea Ripley','Roxanne Perez','Stephanie Vaquer','Zoey Stark']
  },
  smackdown: {
    m: ['Aleister Black','Alex Shelley','Angel','Angelo Dawkins','Apollo Crews','Axiom','Berto','Carmelo Hayes','Chris Sabin','Cody Rhodes','Damian Priest','Dexter Lumis','Drew McIntyre','Elton Prince','Erick Rowan','Ilja Dragunov','Jacob Fatu','JC Mateo','Joe Gacy','Johnny Gargano','Kevin Owens','Kit Wilson','Montez Ford','The Miz','Nathan Frazer','Nick Aldis','R-Truth','Randy Orton','Rey Fenix','Roman Reigns','Sami Zayn','Santos Escobar','Shinsuke Nakamura','Solo Sikoa','Talla Tonga','Tama Tonga','Tonga Loa','Trick Williams','Uncle Howdy'],
    f: ['Alba Fyre','Alexa Bliss','B-Fab','Bianca Belair','Candice LeRae','Charlotte Flair','Chelsea Green','Giulia','Jade Cargill','Jordynne Grace','Kiana James','Lash Legend','Michin','Nia Jax','Nikki Cross','Piper Niven','Tiffany Stratton','Zelina Vega']
  },
  nxt: {
    m: ['Andre Chase','Brooks Jensen','Channing Lorenzo','Charlie Dempsey','Ethan Page','Hank Walker','Joe Hendry','Josh Briggs','Lexis King','Myles Borne','Noam Dar','Ricky Saints','Shawn Spears','Tank Ledger','Tavion Heights',"Tony D'Angelo"],
    f: ['Blake Monroe','Fallon Henley','Izzi Dame','Jacy Jayne','Jaida Parker','Karmen Petrovic','Kelani Jordan','Lola Vice','Nikkita Lyons','Sol Ruca','Tatum Paxley','Thea Hail','Wendy Choo','Wren Sinclair','Zaria']
  },
  // Free agents (incl. the AAA group from the game)
  fa: {
    m: ['Ridge Holland','Tommaso Ciampa','Tyler Breeze','Yoshiki Inamura','Omos','El Hijo Del Vikingo','Flammer','Mr Iguana','Pagano','Psycho Clown'],
    f: ['Jazmyn Nyx','Lady Shani']
  },
  legends: {
    m: ['Abyss','Afa','AJ Styles','Andre The Giant','Ax','Batista','Big E','Billy Gunn','Boogeyman','Booker T','Bray Wyatt','Bret Hart','British Bulldog','Bubba Ray Dudley','Cactus Jack','CM Hart','Crush',"D'Lo Brown",'D-Von Dudley','Diamond Dallas Page','Diesel','Doink The Clown','Dude Love','Dusty Rhodes','Eddie Guerrero','Eric Bischoff','Faarooq','The Fiend Bray Wyatt','Goldberg','The Great Khali','The Great Muta','Haku','Hollywood Hogan','Honky Tonk Man','Hulk Hogan','Hunter Hearst Helmsley','The Hurricane','The Iron Sheik','JBL','Jean-Paul Levesque','Jesse The Body Ventura','Jim The Anvil Neidhart','John Cena','Kane','Ken Shamrock','Kevin Nash','Kurt Angle','Lex Luger','Macho Man Randy Savage','Mankind','Mark Henry','Mosh','Mr Perfect','New Jack','Paul Orndorff','Ravishing Rick Rude','Razor Ramon','Rick Steiner','Rikishi','Road Dogg','Rob Van Dam','The Rock','Rocky Maivia','Rosey','Rowdy Roddy Piper','The Sandman','Scott Hall','Scott Steiner','Shawn Michaels','Sid Justice','Sika','Smash','Stone Cold Steve Austin','Superstar Billy Graham','Syxx','Tama','Terry Funk','Thrasher','Tito Santana','Triple H','Ultimate Warrior','Umaga','Undertaker','Vader','Wade Barrett','William Regal','X-Pac','Yokozuna'],
    f: ['Alundra Blayze','Bull Nakano','Chyna','Eve Torres','Lita','Maryse','Michelle McCool','Molly Holly','Sensational Sherri','Stacy Keibler','Stephanie McMahon','Trish Stratus','Victoria']
  }
};

// Default teams [name, brand, members]
export const TEAMS = [
  ['The Usos','raw',['Jey Uso','Jimmy Uso']],
  ['The New Day','raw',['Kofi Kingston','Xavier Woods']],
  ['The War Raiders','raw',['Erik','Ivar']],
  ['New Catch Republic','raw',['Pete Dunne','Tyler Bate']],
  ['Alpha Academy','raw',['Otis','Akira Tozawa']],
  ['The Kabuki Warriors','raw',['Asuka','Kairi Sane']],
  ['Motor City Machine Guns','smackdown',['Alex Shelley','Chris Sabin']],
  ['The Street Profits','smackdown',['Angelo Dawkins','Montez Ford']],
  ['Los Garza','smackdown',['Angel','Berto']],
  ['Pretty Deadly','smackdown',['Elton Prince','Kit Wilson']],
  ['Fraxiom','smackdown',['Axiom','Nathan Frazer']],
  ['MFT','smackdown',['Tama Tonga','Tonga Loa']]
];

// Brand / show defaults. dow: 0=Mon ... 6=Sun
export const BRANDS = [
  { key: 'raw', name: 'Raw', short: 'RAW', color: '#e5172f', dow: 0 },
  { key: 'smackdown', name: 'SmackDown', short: 'SD', color: '#1f5bff', dow: 4 },
  { key: 'nxt', name: 'NXT', short: 'NXT', color: '#f2c200', dow: 1 }
];

// [name, brandKey, gender m/f/x, type singles/tag]
export const TITLES = [
  ['World Heavyweight Championship','raw','m','singles'],
  ['Intercontinental Championship','raw','m','singles'],
  ['World Tag Team Championship','raw','m','tag'],
  ["Women's World Championship",'raw','f','singles'],
  ["Women's Intercontinental Championship",'raw','f','singles'],
  ["Women's Tag Team Championship",'raw','f','tag'],
  ['Undisputed WWE Championship','smackdown','m','singles'],
  ['United States Championship','smackdown','m','singles'],
  ['WWE Tag Team Championship','smackdown','m','tag'],
  ["WWE Women's Championship",'smackdown','f','singles'],
  ["Women's United States Championship",'smackdown','f','singles'],
  ['NXT Championship','nxt','m','singles'],
  ['NXT North American Championship','nxt','m','singles'],
  ['NXT Tag Team Championship','nxt','m','tag'],
  ["NXT Women's Championship",'nxt','f','singles'],
  ["NXT Women's North American Championship",'nxt','f','singles']
];

export const BRIEFCASES = [
  ["Men's Money in the Bank", 'm'],
  ["Women's Money in the Bank", 'f']
];

// Default PLEs: [name, month 0-11, week 1-4, dow, brandKeys or 'all']
export const PLES = [
  ['Saturday Night\'s Main Event', 0, 2, 5, 'all'],
  ['Royal Rumble', 0, 4, 5, 'all'],
  ['Elimination Chamber', 1, 4, 5, 'all'],
  ['WrestleMania', 3, 3, 5, 'all'],
  ['Backlash', 4, 2, 5, 'all'],
  ['Money in the Bank', 5, 1, 5, 'all'],
  ['Night of Champions', 5, 4, 5, 'all'],
  ['SummerSlam', 7, 1, 5, 'all'],
  ['Clash in Paris', 7, 4, 6, 'all'],
  ['Wrestlepalooza', 8, 3, 5, 'all'],
  ['Crown Jewel', 9, 2, 5, 'all'],
  ['Survivor Series', 10, 4, 5, 'all'],
  ['NXT Stand & Deliver', 3, 3, 4, ['nxt']],
  ['NXT Halloween Havoc', 9, 4, 6, ['nxt']]
];

export const MATCH_TYPES = ['Singles','Tag Team','Triple Threat','Fatal 4-Way','Six-Man Tag','Eight-Man Tag','Handicap','Ladder Match','Tables Match','TLC Match','Extreme Rules','No Holds Barred','Last Man Standing','Iron Man','Submission','Steel Cage','Hell in a Cell','Elimination Chamber','War Games','Money in the Bank','Royal Rumble','Battle Royal','Gauntlet','Falls Count Anywhere','I Quit','Inferno','Dumpster','Casket','Ambulance','Street Fight','Tornado Tag','Elimination Tag','Mixed Tag'];

export const FINISHES = ['Pinfall','Submission','DQ','Count-out','KO','Escape','Retrieve','Elimination','Inne'];
