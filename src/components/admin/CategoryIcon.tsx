import {
  Crown,
  Eye,
  Flame,
  Footprints,
  Gem,
  Glasses,
  Heart,
  Package,
  Palette,
  PawPrint,
  Shield,
  Shirt,
  ShoppingBag,
  Smile,
  Sparkles,
  Star,
  Sword,
  Tag,
  Theater,
  Wand2,
  type LucideIcon,
} from 'lucide-react';
import { sanitizeCategoryIcon, type CategoryIconKey } from '../../lib/itemCategories';

const ICON_COMPONENTS: Record<CategoryIconKey, LucideIcon> = {
  crown: Crown,
  shirt: Shirt,
  footprints: Footprints,
  sparkles: Sparkles,
  glasses: Glasses,
  theater: Theater,
  wand: Wand2,
  gem: Gem,
  shield: Shield,
  sword: Sword,
  star: Star,
  flame: Flame,
  heart: Heart,
  palette: Palette,
  eye: Eye,
  smile: Smile,
  paw: PawPrint,
  bag: ShoppingBag,
  package: Package,
  tag: Tag,
};

interface CategoryIconProps {
  icon?: string | null;
  className?: string;
}

export function CategoryIcon({ icon, className = 'w-4 h-4' }: CategoryIconProps) {
  const key = sanitizeCategoryIcon(icon);
  const Icon = ICON_COMPONENTS[key] || Sparkles;
  return <Icon className={className} aria-hidden="true" />;
}
