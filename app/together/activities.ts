import {
  Phone,
  Utensils,
  BookOpen,
  Coffee,
  Footprints,
  Clapperboard,
  Sunset,
  Mountain,
  Luggage,
  Gamepad2,
  Headphones,
  BookOpenText,
  type LucideIcon,
} from 'lucide-react';
import { plans } from '@/lib/together';

const icons: Record<(typeof plans)[number]['name'], LucideIcon> = {
  打个电话: Phone,
  约顿饭: Utensils,
  逛书店: BookOpen,
  喝咖啡: Coffee,
  散散步: Footprints,
  看电影: Clapperboard,
  看日落: Sunset,
  去爬山: Mountain,
  去旅行: Luggage,
  打游戏: Gamepad2,
  互相荐歌: Headphones,
  读同一本书: BookOpenText,
};
export const activities = plans.map((plan, index) => ({ ...plan, Icon: icons[plan.name], bit: 1 << index }));
