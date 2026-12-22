/** Cycles facings replace only registered pieces of interface hardware. Leave
 * diagrams, game-specific trays and irregular silhouettes to their own assets.
 * The caps are measured in source texels, not percentages of the live button. */
const hardware=import.meta.glob<string>('../../assets/realms/trim/*.webp',{eager:true,query:'?url',import:'default'});

const trim:Record<string,string>={
  // Keep the original leafy HUD and jewel-tipped question banner.
  'frames/glacier_panel_v3':'slate',
  'frames/pvp_question_v3_hollow':'empty',
  'frames/potion_panel_v3':'tide',
  'frames/paper1_hud_v3':'amethyst',
  'frames/paper2_panel_v3':'amethyst',
  'buttons/paper_gold_v3':'vellum',
  'buttons/paper_purple_v3':'amethyst',
  'buttons/scale_key_v4':'sapphire',
  'buttons/angle_answer_v4':'lapis',
  'buttons/sapphire_answer_v3':'lapis',
  'buttons/emerald_answer_wide_v3':'lichen',
  'buttons/amber_answer_v4':'sapphire',
  'buttons/pvp_submit_v2':'vellum',
  'buttons/potion_reset_v3':'garnet',
  'buttons/forge_clear_v2':'sapphire',
  'buttons/forge_strike_v2':'vellum',
  'buttons/ops_answer_v3':'vellum',
};
export function facing(name:string,box:{w:number;h:number}){
  const key=trim[name];
  const source=hardware['../../assets/realms/trim/'+key+'.webp'];
  if(!source)return;
  const panel=name.startsWith('frames/');
  const edge=Math.min(box.h,box.w);
  // Keep 3–5 px free at each edge of a small key. The cap also has to
  // encompass the whole jewel, including its bevel.
  const cap=panel?64:72;
  const scale=panel?Math.min(.34,edge/415):Math.min(.235,edge/477);
  return {key,source,cap,scale};
}
