import { call } from '@ury/core';

export interface MenuItem {
  item: string;
  item_name: string;
  item_image: string | null;
  rate: number | string;
  course: string;
  course_label?: string;
  accepts_meat_point?: boolean;
  addons?: Array<{ id: string; name: string; price: number }>;
  trending?: boolean;
  popular?: boolean;
  recommended?: boolean;
  description?: string;
  special_dish?: 1 | 0;
}

export interface ComboOfferSide {
  item: string;
  comboPrice: number;
}

export interface ComboOfferConfig {
  enabled: boolean;
  title?: string;
  subtitle?: string;
  sides: ComboOfferSide[];
  drinks: string[];
}

export interface MultiBurgerComboTier {
  id: string;
  title?: string;
  shortLabel?: string;
  description?: string;
  burgerCount: number;
  discountAmount: number;
}

export interface MultiBurgerCombosConfig {
  enabled: boolean;
  categoryLabel?: string;
  tiers: MultiBurgerComboTier[];
}

export interface GetMenuResponse {
  message: {
    items: MenuItem[];
    combo_offer?: ComboOfferConfig | null;
    multi_burger_combos?: MultiBurgerCombosConfig | null;
  };
}

export interface GetAggregatorMenuResponse {
  message: MenuItem[];
}

export const getRestaurantMenuWithMeta = async (
  posProfile: string,
  room: string | null,
  order_type: string | null
) => {
  try {
    const response = await call.get<GetMenuResponse>(
      'ury.ury_pos.api.getRestaurantMenu',
      {
        pos_profile: posProfile,
        room: room,
        order_type: order_type,
      }
    );
    return {
      items: response.message.items,
      comboOffer: response.message.combo_offer ?? null,
      multiBurgerCombos: response.message.multi_burger_combos ?? null,
    };
  } catch (error: any) {
    if (error._server_messages) {
      const messages = JSON.parse(error._server_messages);
      const message = JSON.parse(messages[0]);
      throw new Error(message.message);
    }
    throw error;
  }
};

export const getRestaurantMenu = async (posProfile: string, room: string | null, order_type: string | null) => {
  const { items } = await getRestaurantMenuWithMeta(posProfile, room, order_type);
  return items;
};

export const getAggregatorMenu = async (aggregator: string) => {
  try {
    const response = await call.get<GetAggregatorMenuResponse>(
      'ury.ury_pos.api.getAggregatorItem',
      {
        aggregator
      }
    );
    return response.message;
  } catch (error: any) {
    if (error._server_messages) {
      const messages = JSON.parse(error._server_messages);
      const message = JSON.parse(messages[0]);
      throw new Error(message.message);
    }
    throw error;
  }
}; 