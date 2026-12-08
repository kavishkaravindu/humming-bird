import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { FOOD_RECIPES, RESORT_MEDIA, type FoodRecipe } from '../data/hotelData';
import { useSiteData } from '../lib/siteData';
import { PageHeader } from '../components/PageHeader';
import { DiningSection } from '../components/DiningSection';
import { ResilientImage } from '../components/ResilientImage';
import { RecipeModal } from '../components/RecipeModal';
import { SectionIntro } from '../components/ui';

interface DiningPageProps {
  onNavigateHome: () => void;
  onReserveTable: () => void;
}

export function DiningPage({ onNavigateHome, onReserveTable }: DiningPageProps) {
  const { restaurants: RESTAURANTS } = useSiteData();
  const [selectedRecipe, setSelectedRecipe] = useState<FoodRecipe | null>(null);

  return (
    <div>
      <PageHeader
        eyebrow="Food & Drink"
        title={
          <>
            Dining at <span className="italic text-champagne">Hummingbird</span>
          </>
        }
        titleLabel="Dining at Hummingbird Surf House"
        description="Our on-site restaurant, garden breakfasts, and room service — plus a few favourite Sri Lankan recipes from our kitchen."
        onNavigateHome={onNavigateHome}
        currentPageLabel="Dining"
        image={RESORT_MEDIA.tunaCrudo}
        imagePosition="center 45%"
      />

      {/* Three ways to dine — alternating editorial rows */}
      <section className="bg-ivory py-28 lg:py-40">
        <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
          <SectionIntro
            eyebrow="Our Restaurants"
            title={
              <>
                {RESTAURANTS.length === 1
                  ? 'One place'
                  : `${['Two', 'Three', 'Four', 'Five', 'Six'][RESTAURANTS.length - 2] ?? 'More'} ways`}{' '}
                <span className="italic text-olive">to dine</span>
              </>
            }
            size="lg"
            className="max-w-2xl mb-20 lg:mb-28"
          />

          <div className="space-y-24 lg:space-y-36">
            {RESTAURANTS.map((venue, idx) => {
              const flip = idx % 2 === 1;
              return (
                <article
                  key={venue.id}
                  className="group grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-16 items-center"
                >
                  <div
                    data-reveal="img"
                    className={`lg:col-span-7 aspect-[4/3] overflow-hidden bg-sand ${flip ? 'lg:order-2' : ''}`}
                  >
                    <ResilientImage
                      src={venue.image}
                      alt={venue.imageAlt}
                      fallbackTitle={venue.name}
                      className="img-zoom w-full h-full object-cover"
                    />
                  </div>
                  <div data-reveal data-reveal-delay="150" className={`lg:col-span-5 ${flip ? 'lg:order-1' : ''}`}>
                    <div className="flex items-center gap-4 eyebrow text-champagne-deep">
                      <span className="tabular-nums">{String(idx + 1).padStart(2, '0')}</span>
                      <span className="block w-8 h-px bg-champagne" aria-hidden="true" />
                      <span>{venue.category}</span>
                    </div>
                    <h3 className="mt-7 display-md text-charcoal">{venue.name}</h3>
                    <p className="mt-6 text-[16px] leading-[1.8] font-light text-muted max-w-md">{venue.description}</p>

                    <dl className="mt-8 border-y border-hairline max-w-md">
                      <div className="py-5 pr-4 flex flex-col-reverse">
                        <dd className="font-serif text-[20px] text-charcoal mt-1 tabular-nums">{venue.hours}</dd>
                        <dt className="field-label">Hours</dt>
                      </div>
                    </dl>
                    <p className="mt-4 text-[13px] tracking-wide text-muted">{venue.setting}</p>

                    <button type="button" onClick={onReserveTable} className="link-line text-forest mt-10">
                      Reserve a Table
                      <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.25} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Menus */}
      <div className="border-t border-hairline">
        <DiningSection showHeader={true} onReserveTable={onReserveTable} />
      </div>

      {/* Recipes */}
      <section id="recipes" className="bg-cream py-28 lg:py-40">
        <div className="max-w-[1480px] mx-auto px-6 lg:px-12">
          <SectionIntro
            eyebrow="From Our Kitchen"
            title={
              <>
                Signature coastal <span className="italic">recipes</span>
              </>
            }
            lede="Try a taste of Hummingbird Surf House at home with three recipes from our kitchen."
            size="lg"
            className="max-w-2xl mb-20"
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-x-10 lg:gap-x-14 gap-y-20">
            {FOOD_RECIPES.map((recipe, idx) => (
              <article
                key={recipe.id}
                data-reveal
                data-reveal-delay={String(idx * 120)}
                className={`group flex flex-col ${idx === 1 ? 'md:mt-20' : ''}`}
              >
                <button
                  type="button"
                  onClick={() => setSelectedRecipe(recipe)}
                  className="block aspect-[4/5] overflow-hidden bg-sand cursor-pointer"
                  aria-label={`View recipe: ${recipe.title}`}
                >
                  <ResilientImage
                    src={recipe.image}
                    alt={recipe.imageAlt}
                    fallbackTitle={recipe.title}
                    className="img-zoom w-full h-full object-cover"
                  />
                </button>
                <div className="pt-8 flex-1 flex flex-col">
                  <div className="eyebrow text-muted tabular-nums">
                    {recipe.prepTime} prep <span className="mx-2 text-hairline">·</span> Serves {recipe.servings}
                  </div>
                  <h3 className="mt-5 font-serif font-light text-[28px] leading-[1.15] text-charcoal">{recipe.title}</h3>
                  <p className="mt-4 text-[15px] leading-[1.8] font-light text-muted flex-1">{recipe.description}</p>
                  <button
                    type="button"
                    onClick={() => setSelectedRecipe(recipe)}
                    className="link-line text-forest mt-8 self-start"
                  >
                    View Full Recipe
                    <ArrowRight className="w-3.5 h-3.5" strokeWidth={1.25} aria-hidden="true" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <RecipeModal recipe={selectedRecipe} onClose={() => setSelectedRecipe(null)} />
    </div>
  );
}
