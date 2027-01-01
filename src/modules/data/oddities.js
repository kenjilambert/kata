// Exemplos absurdos, todos de fonte pública e conferidos nela em 31/12/2026.
import { party, driveway } from './hours.js';
const text = (name) => ({ name, type: 'text' });
const num = (name) => ({ name, type: 'num' });
// medida de apoio: aparece na tabela e na dispersão, mas não se mistura com a principal
const side = (name) => ({ name, type: 'num', side: true });
// colunas que são pedaços do mesmo total
const part = (name) => ({ name, type: 'num', part: true });
const date = (name) => ({ name, type: 'date' });
/** "pt~en~1~2" por linha; com um nome só, ele vale nas duas línguas. */
const list = (s) => s.split('|').map((r) => r.split('~'));
const round = (v, n = 1) => +v.toFixed(n);

// IBGE: galináceos (Pesquisa da Pecuária Municipal 2025) e habitantes (Censo 2022)
const HENS = list('Nova Bréscia, RS~6300000~3044|Urutaí, GO~5382000~3553|São Sebastião do Oeste, MG~11588000~8815|Coqueiro Baixo, RS~1657085~1290|Ponte Preta, RS~1974786~1575|Westfália, RS~3590100~3098|Munhoz de Melo, PR~4161971~3951|Barra do Jacaré, PR~2953228~2814|São José da Varginha, MG~4516000~4536|Fagundes Varela, RS~2294549~2566|Rio das Antas, SC~5557000~6253|Sério, RS~1677176~1941');
// as três cidades com mais de cada bicho por habitante: bichos e gente
const HERD = [
  ['Porco', 'Pigs', 'Jateí, MS~246559~3586|Cunhataí, SC~122637~1968|Iomerê, SC~155000~2877'],
  ['Codorna', 'Quails', 'Pouso Alto, MG~1172200~6566|Pedras Grandes, SC~757583~4245|Santa Maria de Jetibá, ES~2928895~41636'],
  ['Boi', 'Cattle', 'Rondolândia, MT~307112~3505|Cocalinho, MT~500351~6220|Cacaulândia, RO~325050~4150'],
  ['Ovelha', 'Sheep', 'Dormentes, PE~418000~17188|Afrânio, PE~315000~18674|Santa Cruz, PE~184347~13841'],
  ['Cabra', 'Goats', 'Macururé, BA~157653~7256|Floresta, PE~390000~30137|Chorrochó, BA~120428~10579'],
  ['Búfalo', 'Buffalo', 'Cutias, AP~90967~4461|Chaves, PA~268890~20757|Amapá, AP~37058~7943'],
  ['Cavalo', 'Horses', 'Pedras Altas, RS~3510~2061|Aceguá, RS~6931~4170|Figueirão, MS~4603~3539'],
];
// IBGE: bois em 2025 e população estimada em 2026
const CATTLE = list('Mato Grosso~MT~31645874~3950330|Rondônia~RO~17089633~1757338|Mato Grosso do Sul~MS~17946309~2946317|Tocantins~TO~11532757~1595994|Acre~AC~5191559~887794|Goiás~GO~22494716~7495033|Pará~PA~25559452~8756324|Roraima~RR~1231062~761012|Maranhão~MA~10323144~7024557|Minas Gerais~MG~22102505~21460311|Rio Grande do Sul~RS~11403760~11233317|Bahia~BA~13792045~14889472|Paraná~PR~8472972~11952456|Sergipe~SE~1479203~2307255|Amazonas~AM~2686769~4360926|Espírito Santo~ES~2164541~4150692|Santa Catarina~SC~4250624~8312759|Alagoas~AL~1485386~3221128|Rio Grande do Norte~RN~1495747~3463737|Piauí~PI~1363083~3392617|Paraíba~PB~1559195~4182828|Ceará~CE~2989015~9302211|Pernambuco~PE~2779499~9583176|São Paulo~SP~10291548~46179008|Rio de Janeiro~RJ~2783227~17225410|Amapá~AP~61413~809953|Distrito Federal~DF~76003~3009996');
// Ministério da Saúde, SIH/SUS, 2025: internações pela causa externa registrada (CID-10), homens e mulheres
const OOPS = list('Picada de cobra~Snake bite~5511~1691|Queda da cama~Fell out of bed~1574~1963|Golpe, chute ou mordida de alguém~Hit, kicked or bitten by someone~2346~516|Objeto no olho ou noutro orifício~Object stuck in an eye or other opening~1725~1061|Picada de escorpião~Scorpion sting~1347~1097|Queda de árvore~Fell from a tree~2009~345|Queda da cadeira~Fell off a chair~1080~1023|Trombada com outra pessoa~Bumped into someone~1422~548|Ataque de cachorro~Dog attack~759~616|Ataque de outro mamífero~Attack by another mammal~1180~193|Queda no parquinho~Playground fall~633~463|Picada de aranha~Spider bite~420~359|Mordida de outro réptil~Bite from another reptile~264~100|Fogos de artifício~Fireworks~310~53|Bicho venenoso do mar~Venomous sea creature~244~106|Abelha ou vespa~Bees and wasps~248~71|Espinho de planta~Plant thorn~18~10|Raio~Struck by lightning~17~5|Terremoto~Earthquake~10~10|Mordida de rato~Rat bite~9~6|Mordida de jacaré~Alligator bite~13~0|Centopeia~Centipede~7~3|Barulho~Noise~1~0');
// RankBrasil, recordes até 2026, em kg
const GIANTS = list('Rapadura~Rapadura sugar block~13160~Santa Cruz da Baixa Verde, PE|Queijo minas~Minas cheese~2870~Ipanema, MG|Panelada~Tripe stew~1831~Imperatriz, MA|Pamonha~Pamonha~1380~Caaporã, PB|Doce de leite~Dulce de leche~1210~Ipanema, MG|Pé de moleque~Peanut brittle~481.86~Piranguinho, MG|Frango com quiabo~Chicken with okra~236~Ipanema, MG|Coxinha~Coxinha~204~Esteio, RS|Panetone~Panettone~79.2~Várzea Paulista, SP|Pão de queijo~Cheese bread~4.03~Ipanema, MG');
// IBGE, Nomes no Brasil, Censo 2010: pessoas com cada nome, pela década em que nasceram
const DECADES = [1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000];
const IDOLS = list('Romário~266~636~1106~1841~2095~10511~39740~3601|Maicon~0~35~86~266~2587~34780~59678~37695|Michael~38~146~239~426~2496~15747~30222~16941|Jackson~92~325~1118~2426~7145~15490~20855~11318|Elvis~20~23~141~1231~4122~6924~9805~2847|Rivelino~0~0~36~270~3852~839~404~146|Ayrton~324~251~325~419~240~316~1166~418|Kennedy~0~0~0~390~467~1008~2968~2654|Thor~0~0~0~0~0~21~110~247|Shakira~0~0~0~0~0~0~101~174|Stallone~0~0~0~0~0~22~30~0');
// IBGE, Censo 2022: habitantes e área (km²)
const TOWNS = list("Não-Me-Toque~RS~Don't Touch Me~17898~361.7|Varre-Sai~RJ~Sweep and Leave~10207~201.9|Passa e Fica~RN~Pass By and Stay~10896~42.1|Anta Gorda~RS~Fat Tapir~5957~242.1|Feliz Deserto~AL~Happy Desert~3963~110.1|Ressaquinha~MG~Little Hangover~4548~183.1|Passa Tempo~MG~Pastime~8473~429.2|Espera Feliz~MG~Happy Wait~24102~317.6|Sério~RS~Serious~1941~98.1|Venha-Ver~RN~Come and See~3014~71.6|Solidão~PE~Loneliness~5210~138.4|Descanso~SC~Rest~8530~287.1|Ponto Chique~MG~Fancy Spot~3747~602.8|Sombrio~SC~Gloomy~29991~143.5|Combinado~TO~Agreed~4756~208.8|Dois Vizinhos~PR~Two Neighbors~44869~418.6|Pato Branco~PR~White Duck~91836~539.1|Céu Azul~PR~Blue Sky~11087~1179.4|Barro Duro~PI~Hard Clay~6640~159.4|Carrasco Bonito~TO~Handsome Executioner~3318~190.4|Tio Hugo~RS~Uncle Hugo~3267~113.9|Tigrinhos~SC~Little Tigers~2329~57");
// NYC Open Data, chamados 311 de ratos, um número por dia de 2025
export const RATS = '30,39,46,29,26,38,47,24,44,36,34,38,60,52,33,65,62,31,36,38,34,37,53,43,32,44,70,59,34,57,49,34,29,57,42,57,47,51,27,30,44,48,41,50,35,31,29,38,42,53,51,47,28,36,57,61,61,71,45,48,24,60,54,46,71,42,45,59,76,81,55,57,68,53,51,77,73,76,64,66,42,42,56,77,65,52,64,43,46,74,70,60,53,66,56,40,74,64,59,69,53,32,47,83,63,75,63,39,45,38,91,75,78,75,58,44,51,78,56,80,84,86,45,41,84,66,86,74,71,68,52,78,76,67,93,94,53,51,80,76,58,56,56,45,45,58,93,77,63,81,61,75,99,74,98,76,59,55,56,99,97,110,91,87,37,55,98,76,84,69,67,60,68,110,85,66,80,78,61,50,99,85,89,66,32,58,65,95,74,72,92,67,62,56,89,87,88,77,64,51,37,90,76,85,57,65,49,46,91,79,73,65,72,64,56,75,79,72,71,81,54,56,70,85,82,87,73,36,45,79,76,70,111,71,61,45,93,72,74,74,64,47,46,61,86,93,76,79,47,55,91,110,70,81,60,55,52,87,72,43,54,40,23,34,64,38,52,61,50,50,41,66,54,61,49,59,33,26,62,66,65,60,57,28,25,41,46,47,50,41,29,39,47,46,62,42,42,41,16,56,42,33,28,28,17,11,36,51,42,33,31,24,30,43,32,34,32,45,25,19,33,30,33,55,36,35,25,49,27,33,17,16,12,25,48,43,33,39,53,21,17,17,38,34,23,25,21,9,23,22,28,20,28,23,12,26,34,16,10,28,15,10,27,24,22'.split(',').map(Number);
// The Squirrel Census, Central Park, outubro de 2018: avistamentos em cada hectare, faixas de 1 a 42 e de A a I
export const SQUIRRELS = '11,27,12,16,8,8,7,4,4|15,17,21,8,12,17,7,6,4|11,21,4,22,17,21,6,13,13|11,11,22,18,12,4,6,6,6|9,10,20,11,16,12,6,1,8|15,9,12,10,6,7,10,5,8|5,15,9,2,11,20,16,26,8|9,18,10,12,10,8,2,15,21|16,19,10,4,7,12,10,15,16|8,9,8,6,3,15,21,8,5|5,13,1,13,11,6,3,13,9|6,3,4,5,14,21,12,8,1|9,2,9,25,24,9,4,10,1|10,11,3,32,28,15,5,12,7|3,8,8,14,15,17,18,10,13|9,4,7,19,20,9,6,6,4|4,6,5,7,14,13,5,2,5|3,0,11,5,1,4,7,5,12|6,7,8,5,5,10,3,6,0|3,13,9,3,2,17,6,0,0|9,12,6,12,5,11,11,6,0|9,12,16,7,2,15,8,4,3|5,7,5,1,1,5,0,1,4|7,1,0,0,0,0,0,0,1|6,2,0,0,0,0,0,0,11|8,1,0,0,0,0,0,0,8|3,2,0,0,0,0,0,0,9|6,3,4,8,0,0,0,0,2|4,7,8,8,0,0,0,2,1|5,21,3,2,4,1,0,4,7|9,7,4,11,10,6,1,5,4|14,10,19,15,30,15,5,4,9|5,18,6,12,22,8,5,2,14|8,4,6,6,2,2,2,8,11|20,11,14,11,11,4,3,2,3|11,9,10,3,5,12,2,4,21|3,11,9,10,14,4,15,10,7|10,7,21,10,17,12,11,2,6|4,7,8,10,7,9,9,7,4|10,17,15,14,7,3,8,2,3|7,16,11,10,11,2,2,0,3|2,2,10,7,6,6,6,7,3'.split('|').map((r) => r.split(',').map(Number));
// o mesmo censo: o que faziam, pela cor do pelo (cinza, canela, preto)
const FURS = [['Cinza', 'Gray'], ['Canela', 'Cinnamon'], ['Preto', 'Black']];
const DOING = list('Procurando comida~Foraging~1183~203~43|Nem aí pra gente~Ignoring people~1219~181~44|Comendo~Eating~619~111~24|Correndo~Running~597~103~26|Fugindo de gente~Running from people~551~87~32|Subindo em árvore~Climbing~533~82~25|Mexendo o rabo~Twitching the tail~338~75~18|Perseguindo outro~Chasing~238~30~7|Chegando perto de gente~Coming up to people~126~44~6');
// concurso de 4 de julho em Coney Island: ano, campeão e campeã
const HOTDOGS = '1985 11.75|1986 15.5|1987 13.5|1988 10|1989 15.5|1990 15|1991 21|1992 19|1993 17|1994 20|1995 19.5|1996 22|1997 24.5|1998 19|1999 21.5|2000 25.125|2001 50|2002 50.5|2003 44.5|2004 53.5|2005 49|2006 53.75|2007 66|2008 59|2009 68|2010 54|2011 62 40|2012 68 45|2013 69 36.75|2014 61 34|2015 62 38|2016 70 38.5|2017 72 41|2018 74 37|2019 71 31|2020 75 48.5|2021 76 30.75|2022 63 40|2023 62 39.5|2024 58 51|2025 70.5 33|2026 66 38.75';
const LANDS = { CA: ['Canadá', 'Canada'], US: ['Estados Unidos', 'United States'], CH: ['Suíça', 'Switzerland'], BE: ['Bélgica', 'Belgium'], IT: ['Itália', 'Italy'], GB: ['Reino Unido', 'United Kingdom'] };
// o recorde de cada ano, em kg
const PUMPKINS = '1976 206 CA|1980 208 CA|1981 224 CA|1984 276 US|1989 342 CA|1990 370 US|1992 375 US|1993 401 US|1994 449 CA|1996 481 US|1998 495 CA|1999 513 US|2000 517 US|2001 572 US|2002 607 US|2003 628 US|2004 656 CA|2005 666 US|2006 681 US|2007 766 US|2009 782 US|2010 821.2 US|2011 824.9 CA|2012 911 US|2013 922 US|2014 1054 CH|2016 1190.5 BE|2021 1226 IT|2023 1247 US|2025 1278.8 GB|2026 1431.5 US';
// Universidade de Washington, Neuroscience for Kids: horas de sono por dia
const SLEEP = list('Morcego~Brown bat~19.9|Gambá~Opossum~19.4|Tatu-canastra~Giant armadillo~18.1|Píton~Python~18|Bebê humano~Human baby~16|Tigre~Tiger~15.8|Esquilo~Squirrel~14.9|Furão~Ferret~14.5|Preguiça~Sloth~14.4|Hamster~Hamster~14.3|Ornitorrinco~Platypus~14|Leão~Lion~13.5|Gato~Cat~12.1|Guepardo~Cheetah~12.1|Galinha~Chicken~11.7|Onça~Jaguar~10.8|Pato~Duck~10.8|Cachorro~Dog~10.6|Raposa~Fox~9.75|Chimpanzé~Chimpanzee~9.7|Porquinho-da-índia~Guinea pig~9.4|Coelho~Rabbit~8.4|Avestruz~Ostrich~8|Humano adulto~Human adult~8|Porco~Pig~7.8|Ovelha~Sheep~5.9|Cabra~Goat~5.3|Girafa~Giraffe~4.5|Golfinho~Dolphin~4|Vaca~Cow~3.9|Burro~Donkey~3.1|Cavalo~Horse~2.9|Elefante~Elephant~2.1');
// Polícia Metropolitana de Tóquio, 2025: voltou pro dono, ficou com quem achou, ficou com a cidade, foi pro lixo ou pra outro órgão
const FATES = [['Devolvido', 'Returned'], ['Quem achou', 'The finder'], ['A cidade', 'The city'], ['Descarte ou repasse', 'Thrown out or passed on']];
const LOST = list('Documentos~IDs and papers~574375~0~0~242638|Cartões e passes~Cards and passes~137859~125477~87292~119148|Roupas e sapatos~Clothes and shoes~19797~277048~147078~14516|Eletrônicos~Electronics~25844~217544~137568~10677|Carteiras~Wallets~226993~46305~64144~159|Guarda-chuvas~Umbrellas~4671~170556~67652~32527|Bolsas~Bags~60248~95447~69353~485|Celulares~Cell phones~119516~0~0~24548|Joias~Jewelry~2171~46811~68526~9|Câmeras e óculos~Cameras and glasses~4961~55943~48452~78');
// USDA e CDC, reunidos em Spurious Correlations: margarina (libras por pessoa) e divórcios no Maine (por mil)
const MARGARINE = [[8.2, 5], [7, 4.7], [6.5, 4.6], [5.3, 4.4], [5.2, 4.3], [4, 4.1], [4.6, 4.2], [4.5, 4.2], [4.2, 4.2], [3.7, 4.1]];
// BFRO, lido em 31/12/2026: relatos por estado dos Estados Unidos
const BIGFOOT = list('Washington~737|California~473|Florida~349|Ohio~339|Illinois~305|Texas~266|Oregon~264|Michigan~233|Missouri~168|Georgia~149|Pennsylvania~135|Colorado~134|New York~123|Kentucky~118|Tennessee~115|Arkansas~114|Oklahoma~113|Wisconsin~111|North Carolina~110|Idaho~108|West Virginia~108|Alabama~103|Virginia~92|Arizona~86|Indiana~82|Minnesota~81|New Jersey~80|Iowa~79|Utah~75|South Carolina~63|Montana~55|Kansas~52|Louisiana~46|New Mexico~44|Massachusetts~39|Maryland~36|Connecticut~31|Wyoming~29|Mississippi~27|Maine~25|Alaska~22|South Dakota~21|Nebraska~19|New Hampshire~17|Vermont~12|Nevada~9|North Dakota~6|Delaware~5|Rhode Island~5');

// FAO 2024 (ovelhas) e Banco Mundial 2024 (habitantes): país, continente, ovelhas por pessoa e ovelhas
const SHEEP = 'MN16.93:24491124 NZ54.46:23583001 AU52.92:79330000 TD02.23:45168961 MR02.17:11208099 TM11.9:14270745 UY41.67:5654270 SS01.2:14353872 LY01.02:7491773 ML01:24483549 KZ10.901:18546044 IS20.894:345440 LS00.819:1913822 SD00.807:40705303 KG10.778:5621278 GR20.749:7774200 SY10.728:17928586 ER00.71:2508985 DZ00.691:32354831 AZ10.69:7041901 IE20.666:3591640 SA10.635:22428136 NA00.634:1921652 BO40.602:7470438 IR10.588:53820779 NE00.58:15669056 UZ10.578:21028100 RO20.548:10443400 MA00.522:19892910 TR10.515:44080584 TN00.496:6094960 AL20.495:1176523 BF00.49:11543571 SN00.472:8726635 KE00.465:26214927 GB20.448:31016701 SO00.42:7987932 TJ10.404:4283000 DJ00.403:470538 NO20.382:2128600 BA20.347:1098899 ZA00.332:21240448 PE40.33:11278083 ET00.311:41050910 AF10.292:12450000 MK20.283:517128 ES20.276:13476030 AR40.272:12440906 GN00.271:3995308 CY10.269:364750 RS20.267:1759424 JO10.266:3076021 YE10.266:10799861 QA10.256:804695 TG00.241:2029331 ME20.232:144916 AM10.228:690565 NG00.224:52136324 GW00.214:472038 PT20.19:2142450 AE10.186:2045170 BJ00.183:2647421 GE10.182:712400 GH00.179:6176664 MD20.176:423608 GY40.159:132162 BG20.158:1016700 KW10.151:737547 IQ10.145:6672540 HR20.143:553000 TZ00.139:9505944 RU20.133:19111986 PK10.13:32731000 CN10.13:182939000 OM10.129:681650 CU30.124:1357728 CM00.122:3551761 SL00.108:934780 BR40.103:21862326 FR20.0961:6607000 IT20.0914:5390350 HU20.0886:846800 CL40.0885:1750000 UG00.0874:4373676 GA00.0871:221154 CF00.0848:452132 CI00.0826:2636786 IN10.079:114623765 LB10.0742:430853 GM00.0692:190879 MX30.0678:8866253 BW00.059:148744 SI20.0549:116825 PY40.0536:371738 ID10.0534:15137290 SK20.051:276464 BI00.0504:708094 LR00.0502:281696 ZW00.0449:746277 LT20.0431:124410 AT20.0426:390940 FJ50.0426:39547 CH20.0416:374239 IL10.04:400000 BH10.0397:63000 CV00.0375:19701 LV20.0372:69640 NL20.0337:607000 EE20.0336:46100 GT30.0332:611329 CO40.032:1689875 KM00.0303:26249 AO00.0301:1140494 SE20.0299:315790 MG00.029:925907 TL10.0278:39000 HT30.0264:311123 MT20.0256:14560 DK20.0248:147980 EC40.0247:448382 DO30.0229:261952 BD10.0225:3903000 VE40.0222:629786 GQ00.022:41686 NP10.0214:633222 FI20.0205:115432 RW00.0203:288916 MW00.0202:436701 CA30.0199:822000 CG00.0199:125957 DE20.0181:1510900 EG00.0167:1950000 CZ20.0165:180368 ZM00.0155:330243 SZ00.0149:18522 US30.0148:5030000 LU20.0142:9635 UA20.0129:488000 BT10.0116:9176 TT30.0113:15471 SR40.0104:6626 MM10.00991:540000 BN10.00941:4356 CD00.00842:920510 BY20.0081:74000 PL20.00737:269538 MZ00.00663:229764 KP10.00622:164779 MU50.00405:5050 MY10.00392:139393 HN30.00157:16971 SV30.00088:5577 LK10.000813:17820 PG50.000691:7309 TH10.000581:41664 CR30.000565:2896 JM30.000462:1311 PH10.000259:30000 JP10.000122:15151 KR10.0000269:1391';
// Banco Mundial e UIT, último ano entre 2022 e 2024: linhas de celular por pessoa
const PHONES = 'FJ55.74 HK13.65 ME22.22 AE12.03 MO12.01 LY01.93 RU21.86 CI01.84 ZA01.79 JP11.78 SV31.77 IL11.77 CO41.74 IR11.74 KR11.73 MU51.73 SG11.72 KW11.67 BW01.64 TH11.61 SA11.6 CY11.56 QA11.54 MA01.53 EE21.51 GE11.5 GW01.47 LU21.46 UY41.46 BH11.44 MT21.42 SR41.42 MN11.41 SE21.41 AR41.4 SZ01.4 MY11.4 SK21.4 LT21.39 PL21.38 CR31.36 AM11.35 CH21.34 CL41.33 IT21.33 LK11.33 CN11.32 BY21.31 SI21.31 NZ51.3 ES21.3 DE21.29 NL21.29 UA21.29 VN11.28 CZ21.27 DK21.27 KZ11.27 PY41.27 TZ01.27 BJ01.26 FI21.26 GM01.26 KE01.26 GA01.25 PE41.25 AT21.24 PT21.24 SN01.24 RS21.24 ID11.23 GB21.23 HR21.22 BA21.21 LV21.21 OM11.21 MD21.2 RO21.2 TT31.19 BN11.18 BG21.18 JM31.18 TN01.18 BF01.17 MX31.17 KH11.16 FR21.16 TL11.16 DZ01.15 PH11.15 AU51.14 GH01.14 GR21.14 MM11.14 GT31.13 GY41.13 IE21.13 US31.13 CV01.12 ML01.12 AZ11.1 KM01.1 PA31.1 UZ11.1 NO21.09 ZM01.09 BD11.08 CM01.08 MK21.08 SL01.08 TR11.08 KG11.07 NI31.06 HU21.05 BE21.04 BR41.02 EC41.02 BT11 IQ11 NP11 BO40.98 GN00.98 EG00.97 CG00.96 CA30.95 DO30.94 ZW00.94 RW00.93 LR00.92 MR00.92 TG00.92 AL20.89 NA00.85 UG00.83 IN10.79 PK10.77 PS10.77 TJ10.76 MG00.75 LB10.74 TD00.73 CU30.73 VE40.73 HN30.71 NG00.71 SY10.71 AO00.7 JO10.7 LS00.7 SD00.7 MW00.69 ET00.65 HT30.65 LA10.65 SB50.62 NE00.61 AF10.6 BI00.6 CD00.59 ER00.59 SO00.57 YE10.51 GQ00.5 MZ00.5 DJ00.48 SS00.48 CF00.39 PG50.39 XK20.35 KP10.24';
// IBGE, Nomes no Brasil, Censo 2010: Romários por 100 mil habitantes e no total
const ROMARIOS = list('Tocantins~TO~85.29~1180|Acre~AC~72.25~530|Maranhão~MA~70.27~4620|Bahia~BA~66.57~9331|Piauí~PI~63.72~1987|Roraima~RR~54.16~244|Pará~PA~50.65~3840|Espírito Santo~ES~50.5~1775|Ceará~CE~49.74~4204|Sergipe~SE~47.24~977|Rondônia~RO~46.47~726|Amazonas~AM~43.05~1500|Amapá~AP~38.83~260|Rio Grande do Norte~RN~34.37~1089|Paraíba~PB~33.48~1261|Pernambuco~PE~33.42~2940|Mato Grosso~MT~32.49~986|Minas Gerais~MG~31.01~6078|Alagoas~AL~30.35~947|Goiás~GO~29.85~1792|Mato Grosso do Sul~MS~21.64~530|Rio de Janeiro~RJ~20.39~3260|Santa Catarina~SC~19.75~1234|Rio Grande do Sul~RS~19.07~2039|Distrito Federal~DF~18.01~463|Paraná~PR~13.16~1374|São Paulo~SP~11.42~4714');
const PARTS = [['África', 'Africa'], ['Ásia', 'Asia'], ['Europa', 'Europe'], ['América do Norte', 'North America'], ['América do Sul', 'South America'], ['Oceania', 'Oceania']];
// IBGE, centro de cada município: latitude e longitude
const SOLITUDE = list('Solidão~-7.58~-37.65|Não-Me-Toque~-28.46~-52.82|Descanso~-26.86~-53.48|Anta Gorda~-28.97~-51.99|Sombrio~-29.07~-49.66|Pato Branco~-26.17~-52.66|Céu Azul~-25.25~-53.76|Varre-Sai~-20.89~-41.83|Espera Feliz~-20.6~-41.93|Passa Tempo~-20.65~-44.49|Ressaquinha~-21.09~-43.75|Ponto Chique~-16.61~-44.97|Combinado~-12.85~-46.5|Carrasco Bonito~-5.34~-48.01|Barro Duro~-5.8~-42.5|Feliz Deserto~-10.28~-36.34|Passa e Fica~-6.44~-35.61|Venha-Ver~-6.32~-38.53');
// NYC Open Data, 311, 2025: ratos por bairro e mês; festa do vizinho por dia da semana e hora, e por mês e hora
const BOROUGHS = list('Brooklyn~442,452,659,721,844,789,809,728,743,540,321,290|Manhattan~426,322,484,469,537,626,527,528,502,366,257,227|Bronx~233,238,312,274,315,379,402,427,265,217,188,139|Queens~188,203,317,316,347,429,368,377,285,200,145,115|Staten Island~31,27,35,55,75,96,76,81,50,44,20,18');
const MONTHS = [['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'], ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']];
const DAYS = [['Domingo', 'Sunday'], ['Segunda', 'Monday'], ['Terça', 'Tuesday'], ['Quarta', 'Wednesday'], ['Quinta', 'Thursday'], ['Sexta', 'Friday'], ['Sábado', 'Saturday']];
const grid = (t) => t.split('|').map((r) => r.split(',').map(Number));
export const PARTY_WEEK = grid('9183,7052,4214,3193,2352,1872,1488,1316,1235,1146,1236,1310,1519,1555,1742,1909,2019,2133,2529,2923,3470,4105,5047,4403|3555,1996,1202,1095,1037,1002,932,928,1008,972,941,973,1015,1054,1049,1121,1180,1338,1406,1481,1609,1824,2375,2018|1605,1125,806,743,636,629,577,539,454,451,706,812,920,1022,1113,1243,1274,1322,1577,1781,1987,2109,2480,2367|2165,1442,1141,949,775,742,725,713,808,843,1055,1137,1170,1180,1196,1247,1316,1411,1523,1620,1755,1910,2579,2372|1906,1508,1267,970,868,765,722,797,828,687,702,826,875,805,874,923,1052,1264,1376,1605,1913,2176,2941,2817|2231,1539,1113,924,772,773,825,799,769,840,1032,1153,1231,1256,1245,1249,1441,1462,1767,2100,2533,3263,4982,5696|5090,3674,2558,1834,1516,1182,1031,966,960,991,1016,1100,1231,1447,1554,1713,1926,2111,2432,3011,3994,5814,9303,10090');
export const PARTY_YEAR = grid('2934,2740,2377,2280,2147,2120,2093,1958,1839,1644,2028,2168,2264,2178,2281,2210,2300,2407,2381,2553,2541,2530,3111,3049|1357,885,531,425,329,242,174,182,173,198,211,239,268,357,464,525,481,507,614,751,874,1041,1469,1459|1469,1022,685,582,440,342,288,271,275,310,342,305,324,312,331,343,432,522,608,645,762,1016,1442,1606|1624,1068,688,453,286,197,129,136,145,138,168,191,245,328,399,349,471,449,640,695,897,1226,1811,1820|2087,1440,771,461,356,217,163,146,175,174,217,263,244,317,291,388,477,549,738,969,1262,1835,2968,2852|2138,1365,736,441,293,168,138,146,129,177,163,171,208,243,261,318,352,469,639,746,1171,1708,2639,2415|2087,1334,779,489,303,170,139,125,113,137,138,112,169,217,277,343,363,388,512,692,1062,1591,2248,2202|2263,1561,905,551,340,242,198,153,150,173,190,227,307,378,356,451,553,547,734,886,1400,1885,2971,2987|2152,1449,951,679,454,384,291,287,252,340,400,479,655,710,705,800,941,974,1031,1320,1506,1736,2531,2478|2880,1868,1174,776,690,638,547,565,631,721,824,918,1021,1075,1098,1208,1248,1376,1589,1859,2176,2546,3296,3391|2228,1655,948,842,794,654,608,608,582,580,702,815,879,844,815,910,1004,1107,1298,1516,1739,1932,2555,2731|2516,1949,1756,1729,1524,1591,1532,1481,1598,1338,1305,1423,1377,1360,1495,1560,1586,1746,1826,1889,1871,2155,2666,2773');
const dayOf2025 = (i) => new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10);
const fourWeeks = (all) => all.map((r, i) => [dayOf2025(i), ...r.map((_, h) => Math.round(Array.from({ length: 28 }, (_, k) => all[(i + k - 14 + 365) % 365][h]).reduce((a, b) => a + b) / 2.8) / 10)]);
const hours = (e) => Array.from({ length: 24 }, (_, h) => num(e ? `${h}:00` : `${h}h`));
/** Distância em km entre dois pontos da Terra. */
const apart = ([a, b], [c, d]) => {
  const r = Math.PI / 180;
  return Math.round(12742 * Math.asin(Math.sqrt(Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2)));
};
const country = (code, e, ja) => {
  try {
    return new Intl.DisplayNames([ja ? 'ja' : e ? 'en' : 'pt-BR'], { type: 'region' }).of(code);
  } catch {
    return code;
  }
};

export const ODDITIES = {
  hens: {
    name: ['Mais galinha que gente', 'More hens than people'], title: ['Mais galinha que gente', 'More hens than people'], sub: ['Galinhas e frangos para cada habitante', 'Hens and chickens for each resident'], source: ['IBGE, 2025 e Censo 2022', 'IBGE, 2025 and 2022 Census'],
    make: (e) => ({ cols: [text(e ? 'City' : 'Cidade'), num(e ? 'Hens per person' : 'Galinhas por pessoa'), side(e ? 'Hens' : 'Galinhas'), side(e ? 'People' : 'Habitantes')], rows: HENS.map(([n, a, p]) => [n, Math.round(a / p), +a, +p]) }),
  },
  herd: {
    name: ['Mais bicho que gente', 'More animals than people'], title: ['Mais bicho que gente', 'More animals than people'], sub: ['Bichos por habitante, nas três cidades campeãs de cada um', 'Animals per resident, in the top three cities for each'], source: ['IBGE, 2025 e Censo 2022', 'IBGE, 2025 and 2022 Census'],
    make: (e) => ({ cols: [text(e ? 'City' : 'Cidade'), text(e ? 'Animal' : 'Bicho'), num(e ? 'Per person' : 'Por pessoa'), side(e ? 'Animals' : 'Bichos'), side(e ? 'People' : 'Habitantes')], rows: HERD.flatMap(([pt, en, s]) => list(s).map(([n, a, p]) => [n, e ? en : pt, round(a / p), +a, +p])) }),
  },
  cattle: {
    name: ['Mais boi que gente', 'More cattle than people'], title: ['Mais boi que gente', 'More cattle than people'], sub: ['Bois para cada habitante, por estado', 'Cattle for each resident, by state'], source: ['IBGE, bois de 2025 e população de 2026', 'IBGE, 2025 cattle and 2026 population'],
    make: (e) => ({ cols: [text(e ? 'State' : 'Estado'), text('UF'), num(e ? 'Cattle per person' : 'Bois por pessoa'), side(e ? 'Cattle' : 'Bois'), side(e ? 'People' : 'Habitantes')], rows: CATTLE.map(([n, uf, a, p]) => [n, uf, round(a / p, 2), +a, +p]) }),
  },
  oops: {
    name: ['Internado por quê', 'In hospital because of what'], title: ['Internado por quê?', 'In hospital because of what?'], sub: ['Internações do SUS em 2025, pela causa registrada', 'Public hospital stays in Brazil in 2025, by recorded cause'], source: ['Ministério da Saúde, SIH/SUS', 'Brazilian Ministry of Health, SIH/SUS'],
    make: (e) => ({ cols: [text(e ? 'Cause' : 'Causa'), num(e ? 'Hospital stays' : 'Internações'), side(e ? 'Men' : 'Homens'), side(e ? 'Women' : 'Mulheres')], rows: OOPS.map((r) => [r[e], +r[2] + +r[3], +r[2], +r[3]]) }),
  },
  hishers: {
    name: ['Homem ou mulher?', 'Man or woman?'], title: ['Homem ou mulher?', 'Man or woman?'], sub: ['Quem foi internado em 2025 por cada uma destas causas', 'Who ended up in hospital in Brazil in 2025, by recorded cause'], source: ['Ministério da Saúde, SIH/SUS', 'Brazilian Ministry of Health, SIH/SUS'],
    make: (e) => ({ cols: [text(e ? 'Cause' : 'Causa'), num(e ? 'Men' : 'Homens'), num(e ? 'Women' : 'Mulheres')], rows: OOPS.slice(0, 12).map((r) => [r[e], +r[2], +r[3]]) }),
  },
  giants: {
    name: ['Comida gigante', 'Giant food'], title: ['Comida gigante', 'Giant food'], sub: ['Peso dos recordes brasileiros, em kg', 'Weight of the Brazilian records, in kg'], source: ['RankBrasil', 'RankBrasil'],
    make: (e) => ({ cols: [text(e ? 'Food' : 'Comida'), num(e ? 'Weight kg' : 'Peso kg'), text(e ? 'City' : 'Cidade')], rows: GIANTS.map((r) => [r[e], +r[2], r[3]]) }),
  },
  idols: {
    name: ['Nome de famoso', 'Famous first names'], title: ['Nome de famoso', 'Famous first names'], sub: ['Brasileiros com cada nome, pela década em que nasceram', 'Brazilians with each name, by the decade they were born'], source: ['IBGE, Censo 2010', 'IBGE, 2010 Census'],
    make: (e) => ({ cols: [text(e ? 'Decade' : 'Década'), ...IDOLS.map((r) => part(r[0]))], rows: DECADES.map((d, i) => [e ? `${d}s` : `Anos ${d === 2000 ? d : d - 1900}`, ...IDOLS.map((r) => +r[i + 1])]) }),
  },
  towns: {
    name: ['Cidades de nome estranho', 'Towns with odd names'], title: ['Eu moro em Anta Gorda', 'I live in Fat Tapir'], sub: ['Habitantes das cidades de nome mais estranho do Brasil', 'People living in the oddest-named towns in Brazil'], source: ['IBGE, Censo 2022', 'IBGE, 2022 Census'],
    make: (e) => ({ cols: [text(e ? 'Town' : 'Cidade'), ...(e ? [text('In English')] : []), text('UF'), num(e ? 'People' : 'Habitantes'), side(e ? 'Area km²' : 'Área km²')], rows: TOWNS.map(([n, uf, en, p, a]) => [n, ...(e ? [en] : []), uf, +p, +a]) }),
  },
  rats: {
    name: ['Ratos em Nova York', 'Rats in New York'], title: ['Hoje tem rato', 'Rats today'], sub: ['Chamados por causa de rato em Nova York, dia a dia em 2025', 'Calls about rats in New York, day by day in 2025'], source: ['NYC Open Data, 311', 'NYC Open Data, 311'],
    make: (e) => ({ cols: [date(e ? 'Day' : 'Dia'), num(e ? 'Calls' : 'Chamados')], rows: RATS.map((v, i) => [new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10), v]) }),
  },
  squirrels: {
    name: ['Esquilos do Central Park', 'Central Park squirrels'], title: ['3.023 esquilos', '3,023 squirrels'], sub: ['Esquilos vistos em cada hectare do Central Park', 'Squirrels seen in each hectare of Central Park'], source: ['The Squirrel Census, 2018', 'The Squirrel Census, 2018'],
    make: (e) => ({ cols: [text(e ? 'Row' : 'Faixa'), ...[...'ABCDEFGHI'].map(part)], rows: SQUIRRELS.map((r, i) => [String(i + 1), ...r]) }),
  },
  furs: {
    name: ['O que os esquilos faziam', 'What the squirrels were doing'], title: ['Nem aí pra gente', 'Ignoring people'], sub: ['O que os esquilos do Central Park faziam, pela cor do pelo', 'What Central Park squirrels were doing, by fur color'], source: ['The Squirrel Census, 2018', 'The Squirrel Census, 2018'],
    make: (e) => ({ cols: [text(e ? 'Fur' : 'Pelo'), text(e ? 'Doing' : 'Fazendo'), num(e ? 'Squirrels' : 'Esquilos')], rows: FURS.flatMap((f, c) => DOING.map((d) => [f[e], d[e], +d[c + 2]])) }),
  },
  hotdogs: {
    name: ['Campeões de cachorro-quente', 'Hot dog champions'], title: ['76 cachorros-quentes', '76 hot dogs'], sub: ['Quantos o campeão de 4 de julho comeu em Coney Island', 'How many the July 4 champion ate at Coney Island'], source: ["Nathan's, via Wikipedia", "Nathan's, via Wikipedia"],
    make: (e) => ({ cols: [text(e ? 'Year' : 'Ano'), num(e ? 'Men' : 'Homens'), num(e ? 'Women' : 'Mulheres')], rows: HOTDOGS.split('|').map((r) => r.split(' ')).map(([y, m, w]) => [y, +m, w ? +w : null]) }),
  },
  pumpkins: {
    name: ['Abóboras gigantes', 'Giant pumpkins'], title: ['Uma abóbora de 1.431 kg', 'A 1,431 kg pumpkin'], sub: ['A abóbora mais pesada do mundo, a cada recorde', 'The heaviest pumpkin in the world, at each record'], source: ['Guinness, via Wikipedia', 'Guinness, via Wikipedia'],
    make: (e) => ({ cols: [date(e ? 'Year' : 'Ano'), num(e ? 'Weight kg' : 'Peso kg'), text(e ? 'Country' : 'País')], rows: PUMPKINS.split('|').map((r) => r.split(' ')).map(([y, v, c]) => [`${y}-10-01`, +v, LANDS[c][e]]) }),
  },
  sleep: {
    name: ['Quanto cada bicho dorme', 'How long animals sleep'], title: ['Quem dorme mais', 'Who sleeps the most'], sub: ['Horas de sono por dia', 'Hours of sleep a day'], source: ['Universidade de Washington', 'University of Washington'],
    make: (e) => ({ cols: [text(e ? 'Animal' : 'Bicho'), num(e ? 'Hours asleep' : 'Horas dormindo'), num(e ? 'Hours awake' : 'Horas acordado')], rows: SLEEP.map((r) => [r[e], +r[2], round(24 - r[2], 2)]) }),
  },
  lost: {
    name: ['Perdidos em Tóquio', 'Lost in Tokyo'], title: ['Perdeu em Tóquio?', 'Lost it in Tokyo?'], sub: ['O destino do que foi achado na rua em 2025', 'What happened to things found on the street in 2025'], source: ['Polícia Metropolitana de Tóquio', 'Tokyo Metropolitan Police'],
    make: (e) => ({ cols: [text(e ? 'Item' : 'Objeto'), text(e ? 'Where it went' : 'Destino'), num(e ? 'Items' : 'Objetos')], rows: LOST.flatMap((r) => FATES.map((f, i) => [r[e], f[e], +r[i + 2]])).filter((r) => r[2] > 0) }),
  },
  margarine: {
    name: ['Margarina e divórcio', 'Margarine and divorce'], title: ['A culpa é da margarina', 'Blame the margarine'], sub: ['Margarina por pessoa nos Estados Unidos e divórcios no Maine', 'Margarine per person in the US and divorces in Maine'], source: ['USDA e CDC, via Tyler Vigen', 'USDA and CDC, via Tyler Vigen'],
    make: (e) => ({ cols: [date(e ? 'Year' : 'Ano'), num(e ? 'Margarine lb' : 'Margarina lb'), num(e ? 'Divorces per 1,000' : 'Divórcios por mil')], rows: MARGARINE.map(([m, d], i) => [`${2000 + i}-01-01`, m, d]) }),
  },
  bigfoot: {
    name: ['Relatos de Pé-grande', 'Bigfoot sightings'], title: ['Eu vi o Pé-grande', 'I saw Bigfoot'], sub: ['Relatos em cada estado dos Estados Unidos', 'Reports in each US state'], source: ['BFRO, 2026', 'BFRO, 2026'],
    make: (e) => ({ cols: [text(e ? 'State' : 'Estado'), num(e ? 'Reports' : 'Relatos')], rows: BIGFOOT.map(([n, v]) => [n, +v]) }),
  },
  sheep: {
    name: ['Mais ovelha que gente', 'More sheep than people'], title: ['Mais ovelha que gente', 'More sheep than people'], sub: ['Ovelhas para cada habitante, país por país', 'Sheep for each resident, country by country'], source: ['FAO e Banco Mundial, 2024', 'FAO and World Bank, 2024'],
    make: (e, ja) => ({ cols: [text(e ? 'Country' : 'País'), text(e ? 'Continent' : 'Continente'), num(e ? 'Sheep per person' : 'Ovelhas por pessoa'), side(e ? 'Sheep' : 'Ovelhas')], rows: SHEEP.split(' ').map((t) => t.split(':')).map(([t, n]) => [country(t.slice(0, 2), e, ja), PARTS[+t[2]][e], +t.slice(3), +n]) }),
  },
  solitude: {
    name: ['Saindo da Solidão', 'Leaving Loneliness'], title: ['Saindo da Solidão', 'Leaving Loneliness'], sub: ['Distância de Solidão, PE, até cidades de nome estranho', 'Distance from a town called Loneliness to other odd names'], source: ['Calculado com dados do IBGE', 'Worked out with IBGE data'],
    make: (e) => ({ cols: [text(e ? 'Town' : 'Cidade'), num('Latitude'), num('Longitude'), num(e ? 'Distance km' : 'Distância km')], rows: SOLITUDE.map(([n, a, b]) => [n, +a, +b, apart([+SOLITUDE[0][1], +SOLITUDE[0][2]], [+a, +b])]) }),
  },
  boroughs: {
    name: ['Ratos por bairro', 'Rats by borough'], title: ['Rato gosta de verão', 'Rats like summer'], sub: ['Chamados por causa de rato em Nova York, mês a mês em 2025', 'Calls about rats in New York, month by month in 2025'], source: ['NYC Open Data, 311', 'NYC Open Data, 311'],
    make: (e) => ({ cols: [text(e ? 'Borough' : 'Bairro'), ...MONTHS[e].map(num)], rows: BOROUGHS.map(([n, v]) => [n, ...v.split(',').map(Number)]) }),
  },
  partyhours: {
    name: ['Festa do vizinho, hora a hora', "The neighbor's party, hour by hour"], title: ['8.760 horas de festa', '8,760 hours of party'], sub: ['Reclamações de festa em Nova York, hora a hora em 2025', 'Party complaints in New York, hour by hour in 2025'], source: ['NYC Open Data, 311', 'NYC Open Data, 311'],
    make: (e) => ({ cols: [date(e ? 'Day' : 'Dia'), ...hours(e)], rows: party().map((r, i) => [dayOf2025(i), ...r]) }),
  },
  partymean: {
    name: ['Festa do vizinho, média', "The neighbor's party, average"], title: ['A madrugada é do vizinho', 'The night belongs to the neighbor'], sub: ['Reclamações de festa em Nova York, média de 4 semanas', 'Party complaints in New York, 4-week average'], source: ['NYC Open Data, 311, 2025', 'NYC Open Data, 311, 2025'],
    make: (e) => ({ cols: [date(e ? 'Day' : 'Dia'), ...hours(e)], rows: fourWeeks(party()) }),
  },
  drivemean: {
    name: ['Carro na garagem dos outros, média', 'Blocked driveways, average'], title: ['Pico de raiva na garagem', 'Peak driveway rage'], sub: ['Garagens bloqueadas em Nova York, média de 4 semanas', 'Blocked driveways in New York, 4-week average'], source: ['NYC Open Data, 311, 2025', 'NYC Open Data, 311, 2025'],
    make: (e) => ({ cols: [date(e ? 'Day' : 'Dia'), ...hours(e)], rows: fourWeeks(driveway()) }),
  },
  driveway: {
    name: ['Carro na garagem dos outros', 'Blocked driveways'], title: ['Tem um carro na minha garagem', 'Someone blocked my driveway'], sub: ['Garagens bloqueadas em Nova York, hora a hora em 2025', 'Blocked driveways in New York, hour by hour in 2025'], source: ['NYC Open Data, 311', 'NYC Open Data, 311'],
    make: (e) => ({ cols: [date(e ? 'Day' : 'Dia'), ...hours(e)], rows: driveway().map((r, i) => [dayOf2025(i), ...r]) }),
  },
  partyweek: {
    name: ['Festa do vizinho, na semana', "The neighbor's party, by weekday"], title: ['Abaixa esse som', 'Turn it down'], sub: ['Reclamações de festa e música alta em Nova York, por dia e hora', 'Complaints about loud music and parties in New York, by day and hour'], source: ['NYC Open Data, 311, 2025', 'NYC Open Data, 311, 2025'],
    make: (e) => ({ cols: [text(e ? 'Day' : 'Dia'), ...hours(e)], rows: PARTY_WEEK.map((r, i) => [DAYS[i][e], ...r]) }),
  },
  partyyear: {
    name: ['Festa do vizinho, no ano', "The neighbor's party, by month"], title: ['A festa do vizinho', "The neighbor's party"], sub: ['Reclamações de festa e música alta em Nova York, por mês e hora', 'Complaints about loud music and parties in New York, by month and hour'], source: ['NYC Open Data, 311, 2025', 'NYC Open Data, 311, 2025'],
    make: (e) => ({ cols: [text(e ? 'Month' : 'Mês'), ...hours(e)], rows: PARTY_YEAR.map((r, i) => [MONTHS[e][i], ...r]) }),
  },
  phones: {
    name: ['Mais celular que gente', 'More phones than people'], title: ['Mais celular que gente', 'More phones than people'], sub: ['Linhas de celular para cada habitante, país por país', 'Cell phone lines for each resident, country by country'], source: ['Banco Mundial e UIT, 2022 a 2024', 'World Bank and ITU, 2022 to 2024'],
    make: (e, ja) => ({ cols: [text(e ? 'Country' : 'País'), text(e ? 'Continent' : 'Continente'), num(e ? 'Lines per person' : 'Linhas por pessoa')], rows: PHONES.split(' ').map((t) => [country(t.slice(0, 2), e, ja), PARTS[+t[2]][e], +t.slice(3)]) }),
  },
  romarios: {
    name: ['Onde moram os Romários', 'Where the Romários live'], title: ['Onde moram os Romários', 'Where the Romários live'], sub: ['Pessoas chamadas Romário a cada 100 mil habitantes, por estado', 'People named Romário for every 100,000 residents, by Brazilian state'], source: ['IBGE, Censo 2010', 'IBGE, 2010 Census'],
    make: (e) => ({ cols: [text(e ? 'State' : 'Estado'), text('UF'), num(e ? 'Romários per 100,000' : 'Romários por 100 mil'), side('Romários')], rows: ROMARIOS.map(([n, uf, p, t]) => [n, uf, +p, +t]) }),
  },
};

// quais servem no lugar de cada tabela comum: o formato é o mesmo, muda o assunto
const FUN = {
  world: ['partyyear', 'squirrels', 'partyweek'], sun: ['partyhours', 'driveway'], cities: ['partyweek', 'boroughs', 'idols'], states: ['hens', 'oops', 'giants', 'towns', 'bigfoot'],
  months: ['idols'], planets: ['hens', 'towns'], moon: ['rats'], primes: ['rats', 'sleep'], apollo: ['pumpkins', 'giants'], letters: ['furs', 'lost'], countries: ['sheep', 'phones'], places: ['solitude'],
};
// onde o assunto ajuda a entender pra que o gráfico serve
const BEST = {
  map: 'cattle', mapletters: 'romarios', mapflow: 'solitude', mapelastic: 'phones', mapscene: 'sheep', mapbubbles: 'sheep', maplines: 'phones', mapglobe: 'sheep',
  pyramid: 'hishers', before: 'hishers', slope: 'hishers', scatter: 'margarine', sunburst: 'herd', flow: 'lost', chord: 'lost', network: 'furs', radar: 'boroughs', rank: 'boroughs',
  pie: 'furs', donut: 'oops', treemap: 'oops', bubbles: 'bigfoot', bars: 'sleep', full: 'sleep', histogram: 'sleep', line: 'idols', river: 'idols', area: 'rats', calendar: 'rats',
  steps: 'giants', picto: 'giants', waffle: 'giants', funnel: 'giants', events: 'pumpkins', number: 'hens', rings: 'hens', columns: 'hotdogs', lollipop: 'towns', heat: 'squirrels',
  hudDial: 'boroughs', hudKnobs: 'boroughs', hudGlobe: 'partyweek', hudArch: 'boroughs', hudTicks: 'partyweek', hudLevels: 'boroughs', hudDots: 'partyweek', hudKeys: 'boroughs',
};
// escolhidos olhando um por um
const LOOK = {
  stain: 'herd', range: 'boroughs', signal: 'squirrels', silk: 'boroughs', weave: 'boroughs', melt: 'boroughs', lens: 'herd', glow: 'hens', nebula: 'herd', fold: 'partyweek', downtown: 'boroughs',
  paint: 'squirrels', pour: 'squirrels', tartan: 'boroughs', burst: 'partyyear',
  sun: 'drivemean', rain: 'drivemean', orb: 'drivemean', tide: 'driveway', ink: 'herd', tunnel: 'partymean', river: 'partymean', press: 'partymean',
};
/** A tabela de exemplo de cada gráfico, na ordem da lista: vizinhos não repetem o assunto. */
export function funOf(charts) {
  const at = {};
  return Object.fromEntries(Object.entries(charts).map(([id, { sample }]) => {
    const l = FUN[sample];
    if (!l) return [id, BEST[id] || sample];
    at[sample] = (at[sample] ?? -1) + 1;
    return [id, BEST[id] || l[at[sample] % l.length]];
  }));
}
/** O mesmo pros visuais prontos: cada um leva um assunto que cabe no formato de tabela em que foi desenhado. */
export function funOfLooks(looks, charts) {
  const at = {};
  return Object.fromEntries(looks.map(([id, , , v]) => {
    const base = v.sample || charts[v.chart].sample;
    const l = FUN[base];
    const own = LOOK[id] || (v.sample ? null : BEST[v.chart]);
    if (own || !l) return [id, own || base];
    at[base] = (at[base] ?? -1) + 1;
    return [id, l[at[base] % l.length]];
  }));
}
