import type {IdeologyId} from '../types/city';
export interface CivicInstitution {name:string;autonomy:number;openness:number;mobilization:number}
// Values are normalized model parameters, not judgments of real governments.
const base:CivicInstitution={name:'Совет общины',autonomy:.5,openness:.5,mobilization:.5};
const groups:Partial<Record<IdeologyId,CivicInstitution>>={
 imperial:{name:'Имперская канцелярия',autonomy:.19,openness:.43,mobilization:.82},
 communal:{name:'Общинное собрание',autonomy:.83,openness:.73,mobilization:.38},
 mercantile:{name:'Торговый совет',autonomy:.65,openness:.9,mobilization:.35},
 technocratic:{name:'Коллегия специалистов',autonomy:.38,openness:.68,mobilization:.58},
 feudal:{name:'Совет вассалов',autonomy:.69,openness:.38,mobilization:.72},
 anarchic:{name:'Сход свободных общин',autonomy:.95,openness:.65,mobilization:.23},
 magocracy:{name:'Круг магистров',autonomy:.37,openness:.45,mobilization:.64},
 stratocracy:{name:'Военный совет',autonomy:.13,openness:.32,mobilization:.96},
 theocracy:{name:'Собор жрецов',autonomy:.27,openness:.24,mobilization:.65},
 tribal_council:{name:'Совет старейшин',autonomy:.79,openness:.42,mobilization:.59},
 plutocracy:{name:'Совет владельцев',autonomy:.39,openness:.72,mobilization:.45},
 alchemical_guild:{name:'Коллегия алхимиков',autonomy:.55,openness:.63,mobilization:.47},
 hermetic:{name:'Закрытый совет',autonomy:.36,openness:.08,mobilization:.48},
 necrocracy:{name:'Совет хранителей праха',autonomy:.18,openness:.18,mobilization:.76},
 nomadic_horde:{name:'Сход кочевых родов',autonomy:.72,openness:.54,mobilization:.85},
 guild_republic:{name:'Палата гильдий',autonomy:.74,openness:.84,mobilization:.42},
 hive_collectivism:{name:'Единый центр роя',autonomy:.1,openness:.15,mobilization:.88},
 shadow_syndicate:{name:'Совет синдикатов',autonomy:.43,openness:.41,mobilization:.5},
 chronocracy:{name:'Совет хранителей времени',autonomy:.39,openness:.48,mobilization:.55},
 ecocracy:{name:'Совет хранителей земель',autonomy:.82,openness:.58,mobilization:.35},
 federalism:{name:'Федеральное собрание',autonomy:.92,openness:.8,mobilization:.53},
 meritocracy:{name:'Коллегия избранных специалистов',autonomy:.56,openness:.76,mobilization:.55},
 lotocracy:{name:'Собрание по жребию',autonomy:.85,openness:.8,mobilization:.4},
 pastoralism:{name:'Совет пастбищ',autonomy:.79,openness:.57,mobilization:.47},
 hydrocracy:{name:'Водная управа',autonomy:.41,openness:.62,mobilization:.52},
 archivism:{name:'Коллегия архивов',autonomy:.53,openness:.64,mobilization:.33},
};
export const civicInstitution=(ideology:IdeologyId):CivicInstitution=>groups[ideology]??base;
