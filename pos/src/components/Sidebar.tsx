import { Grid3X3, Sparkles } from 'lucide-react';
import { CategoryIcon } from '../lib/category-icons';
import { usePOSStore } from '../store/pos-store';
import {
  SidebarContainer,
  SidebarCard,
  SidebarActiveIndicator,
  sidebarItemVariants,
  Button,
  Badge,
} from '@ury/ui';
import CommentDialog from './CommentDialog';
import { useState } from 'react';
import { t } from '../i18n';

interface SidebarProps {
  disabled?: boolean;
}

const CATEGORY_LABELS: Record<string, string> = {
  beverages: 'Bebidas',
  starters: 'Porções & Entradas',
  'main course': 'Hambúrgueres',
  'main courses': 'Hambúrgueres',
  desserts: 'Sobremesas',
};

export const getCategoryLabel = (label: string, name: string) => {
  const key = (name || label).trim().toLowerCase();
  return CATEGORY_LABELS[key] || label;
};

const Sidebar = ({ disabled }: SidebarProps) => {
  const {
    selectedCategory,
    setSelectedCategory,
    quickFilter,
    setQuickFilter,
    menuItems,
    categories,
    orderComment,
    setOrderComment,
  } = usePOSStore();
  const [showCommentDialog, setShowCommentDialog] = useState(false);

  const getCategoryCount = (category: string) =>
    menuItems.filter((item) => item.course === category).length;

  const getAllItemsCount = () => menuItems.length;
  const specialCount = menuItems.filter((item) => item.special_dish === 1).length;

  const isAllActive = selectedCategory === '' && quickFilter === 'all';
  const isSpecialActive = quickFilter === 'special';

  const handleCommentSave = (comment: string) => {
    setOrderComment(comment);
  };

  return (
    <SidebarContainer disabled={disabled} className="hidden md:flex md:w-52 lg:w-60">
      <nav className="flex-1 p-4 overflow-y-auto">
        <SidebarCard>
          <h2 className="text-xs font-medium text-gray-500 uppercase tracking-wide mb-3 px-1">
            {t('pos_sidebar.categories')}
          </h2>

          {/* Todos os Itens */}
          <Button
            onClick={() => {
              setQuickFilter('all');
              setSelectedCategory('');
            }}
            variant="ghost"
            className={sidebarItemVariants({ active: isAllActive }) + ' mb-1'}
            disabled={disabled}
          >
            {isAllActive && <SidebarActiveIndicator />}
            <div className="flex items-center gap-3 ms-1">
              <Grid3X3 className="w-4 h-4 text-gray-500" />
              <span>{t('pos_sidebar.all_items')}</span>
            </div>
            <Badge
              variant="secondary"
              size="sm"
              className="text-xs text-gray-500 bg-gray-100 min-w-[24px] text-center tabular-nums"
            >
              {getAllItemsCount()}
            </Badge>
          </Button>

          {/* Destaques integrados na lateral (sem faixa extra no topo) */}
          {specialCount > 0 && (
            <Button
              onClick={() => {
                setSelectedCategory('');
                setQuickFilter(isSpecialActive ? 'all' : 'special');
              }}
              variant="ghost"
              className={sidebarItemVariants({ active: isSpecialActive }) + ' mb-1'}
              disabled={disabled}
            >
              {isSpecialActive && <SidebarActiveIndicator />}
              <div className="flex items-center gap-3 ms-1">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>{t('menu.special_items')}</span>
              </div>
              <Badge
                variant="secondary"
                size="sm"
                className="text-xs text-amber-700 bg-amber-50 min-w-[24px] text-center tabular-nums"
              >
                {specialCount}
              </Badge>
            </Button>
          )}

          <div className="h-px bg-gray-200 my-2.5 mx-1" />

          {/* Categorias do Cardápio */}
          <div className="space-y-1">
            {categories.map((category) => {
              const count = getCategoryCount(category.name);
              const isActive = selectedCategory === category.name && quickFilter === 'all';
              return (
                <Button
                  key={category.name}
                  onClick={() => {
                    setQuickFilter('all');
                    setSelectedCategory(category.name);
                  }}
                  variant="ghost"
                  className={sidebarItemVariants({ active: isActive })}
                  disabled={disabled}
                >
                  {isActive && <SidebarActiveIndicator />}
                  <div className="flex items-center gap-3 ms-1">
                    <CategoryIcon
                      name={category.icon}
                      courseName={category.name}
                      className="w-4 h-4 text-gray-500 flex-shrink-0"
                    />
                    <span className="text-start">
                      {getCategoryLabel(category.label, category.name)}
                    </span>
                  </div>
                  <Badge
                    variant="secondary"
                    size="sm"
                    className="text-xs text-gray-500 bg-gray-100 min-w-[24px] text-center tabular-nums"
                  >
                    {count}
                  </Badge>
                </Button>
              );
            })}
          </div>
        </SidebarCard>
      </nav>

      <CommentDialog
        isOpen={showCommentDialog}
        onClose={() => setShowCommentDialog(false)}
        onSave={handleCommentSave}
        initialComment={orderComment}
      />
    </SidebarContainer>
  );
};

export default Sidebar;
