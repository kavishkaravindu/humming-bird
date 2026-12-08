import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X } from 'lucide-react';
import type { FoodRecipe } from '../data/hotelData';
import { ResilientImage } from './ResilientImage';
import { useBodyLock, EASE_LUXE } from './ui';

interface RecipeModalProps {
  recipe: FoodRecipe | null;
  onClose: () => void;
}

export function RecipeModal({ recipe, onClose }: RecipeModalProps) {
  const [checkedIngredients, setCheckedIngredients] = useState<string[]>([]);

  useBodyLock(Boolean(recipe));

  useEffect(() => {
    setCheckedIngredients([]);
  }, [recipe?.id]);

  useEffect(() => {
    if (!recipe) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [recipe, onClose]);

  const toggleIngredient = (item: string) => {
    setCheckedIngredients((prev) => (prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]));
  };

  return (
    <AnimatePresence>
      {recipe && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.5, ease: EASE_LUXE }}
          onClick={onClose}
          className="fixed inset-0 z-[90] bg-forest/70 backdrop-blur-[2px] flex items-stretch sm:items-center justify-center sm:p-6 lg:p-10"
          role="dialog"
          aria-modal="true"
          aria-labelledby="recipe-modal-title"
        >
          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.8, ease: EASE_LUXE }}
            onClick={(e) => e.stopPropagation()}
            className="relative bg-ivory w-full max-w-6xl max-h-full sm:max-h-[92vh] overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-[5fr_7fr]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close recipe"
              className="absolute top-4 right-4 z-10 w-11 h-11 rounded-full bg-ivory/95 text-charcoal flex items-center justify-center hover:bg-forest hover:text-ivory transition-colors duration-500 cursor-pointer"
            >
              <X className="w-4 h-4" strokeWidth={1.25} />
            </button>

            <div className="relative aspect-[4/3] lg:aspect-auto bg-sand overflow-hidden">
              <ResilientImage
                src={recipe.image}
                alt={recipe.imageAlt}
                fallbackTitle={recipe.title}
                loading="eager"
                className="absolute inset-0 w-full h-full object-cover"
              />
            </div>

            <div className="p-8 sm:p-12 lg:overflow-y-auto lg:max-h-[92vh] space-y-12">
              <div>
                <div className="eyebrow text-champagne-deep mb-5">{recipe.course}</div>
                <h3 id="recipe-modal-title" className="font-serif font-light text-[clamp(2rem,3.2vw,2.9rem)] leading-[1.08] text-charcoal pr-10">
                  {recipe.title}
                </h3>
                <p className="mt-6 text-[15.5px] leading-[1.85] font-light text-muted">{recipe.description}</p>

                <dl className="mt-8 grid grid-cols-3 border-y border-hairline">
                  {[
                    ['Prep', recipe.prepTime],
                    ['Cook', recipe.cookTime],
                    ['Serves', String(recipe.servings)],
                  ].map(([k, v], i) => (
                    <div key={k} className={`flex flex-col-reverse py-5 ${i > 0 ? 'pl-5 border-l border-hairline' : ''}`}>
                      <dd className="font-serif text-[24px] text-charcoal mt-1 tabular-nums">{v}</dd>
                      <dt className="field-label">{k}</dt>
                    </div>
                  ))}
                </dl>
              </div>

              <div>
                <h4 className="font-serif font-light text-[28px] text-charcoal mb-5">Ingredients</h4>
                <ul className="divide-y divide-hairline/70">
                  {recipe.ingredients.map((ingredient) => {
                    const isChecked = checkedIngredients.includes(ingredient);
                    return (
                      <li key={ingredient}>
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={isChecked}
                          onClick={() => toggleIngredient(ingredient)}
                          className="w-full text-left flex items-start gap-4 py-3 text-[14.5px] cursor-pointer group"
                        >
                          <span
                            className={`mt-1 w-4 h-4 border flex items-center justify-center shrink-0 transition-colors duration-300 ${
                              isChecked ? 'bg-forest border-forest' : 'border-ink/30 group-hover:border-forest'
                            }`}
                            aria-hidden="true"
                          >
                            {isChecked && <span className="w-1.5 h-1.5 bg-champagne" />}
                          </span>
                          <span className={`transition-colors ${isChecked ? 'line-through text-muted/70' : 'text-ink'}`}>
                            {ingredient}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div>
                <h4 className="font-serif font-light text-[28px] text-charcoal mb-6">Preparation</h4>
                <ol className="space-y-6">
                  {recipe.steps.map((stepText, idx) => (
                    <li key={idx} className="grid grid-cols-[44px_1fr] gap-2 text-[15px] leading-[1.8] font-light text-ink">
                      <span className="font-serif text-[26px] leading-none text-champagne-deep tabular-nums">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span>{stepText}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <blockquote className="border-l border-champagne pl-6">
                <div className="eyebrow text-champagne-deep mb-3">Chef’s Note</div>
                <p className="font-serif italic text-[21px] leading-[1.5] text-charcoal">{recipe.chefNote}</p>
              </blockquote>

              <button type="button" onClick={onClose} className="btn btn-primary">
                Close Recipe
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
