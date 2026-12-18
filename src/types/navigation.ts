import { EraId, IdeologyId, PolityType, ReligionId, TraditionId } from './city';
import { HistoryEventCategory, WorldCityPin } from './world';

export type AppTab = 'world' | 'nature' | 'states' | 'settlements' | 'city' | 'history' | 'scriptures' | 'catalog' | 'archive' | 'languages';

export type CatalogCategory =
  | 'symbols'
  | 'causality'
  | 'continents'
  | 'great_places'
  | 'races'
  | 'eras'
  | 'ideologies'
  | 'religions'
  | 'traditions'
  | 'elementals'
  | 'polities';

export type NavTarget =
  | { tab: 'states'; regionId?: number }
  | { tab: 'catalog'; category: CatalogCategory; itemId?: string }
  | { tab: 'scriptures'; religionId: ReligionId; elementalId?: string; raceId?: string }
  | {
      tab: 'city';
      cityPin?: WorldCityPin;
      applyIdeology?: IdeologyId;
      applyReligion?: ReligionId;
      applyRaceId?: string;
      applyEraId?: EraId;
      applyElementalId?: string;
      applyTradition?: TraditionId;
      applyPolityType?: PolityType;
    }
  | {
      tab: 'world';
      focusCityId?: string;
      focusGreatPlaceId?: string;
      focusContinentId?: string;
      focusNatureId?:string;
      focusRegionId?:number;
    }
  | { tab: 'history'; category?: HistoryEventCategory };
