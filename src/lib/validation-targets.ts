export const reportFieldId = (id: string, field: string): string => field === 'name' ? 'entry-report-' + id : 'report-' + id + '-' + field;
export const supportFieldId = (id: string, field: string): string => field === 'name' ? 'entry-support-' + id : 'support-' + id + '-' + field;
export const miscFieldId = (id: string, field: string): string => field === 'name' ? 'entry-misc-' + id : 'misc-' + id + '-' + field;
export const cocktailFieldId = (id: string, field: 'name' | 'price'): string => field === 'name' ? 'entry-cocktail-' + id : 'cocktail-price-' + id;
export const exclusionFieldId = (serverId: string, drinkId: string): string => 'exclusion-' + serverId + '-' + drinkId;
export const serverLocation = (id: string, name: string, field: string, label: string): ValidationLocation => ({
  tab:'reports', serverId:id, fieldId:reportFieldId(id,field), label:name + ' · ' + label,
});
export const supportLocation = (role: PayoutRole, label: string, fieldId = 'support-title-' + role): ValidationLocation => ({
  tab:'staff', role, fieldId, label,
});
export const cocktailLocation = (id: string, name: string, field: 'name' | 'price'): ValidationLocation => ({
  tab:'reports', catalog:true, fieldId:cocktailFieldId(id,field), label:'Excluded cocktails · ' + name + ' · ' + (field === 'name' ? 'Name' : 'Unit price'),
});
