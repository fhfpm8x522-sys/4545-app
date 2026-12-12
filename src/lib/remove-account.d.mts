import type {SupabaseClient} from "@supabase/supabase-js";
export function removeAccount(api:SupabaseClient,uid:string,token:string,confirmation:string):Promise<void>;