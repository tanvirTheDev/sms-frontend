/** @format */
import type { FieldValues, Resolver } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import type { z } from "zod"

// @hookform/resolvers v5 + zod v4 types the resolver against z.input (unknown for
// z.coerce fields), but our forms and child components are declared with z.infer
// (z.output). This cast aligns the resolver to the form's field-value type.
export function formResolver<TOutput extends FieldValues, TInput>(
    schema: z.core.$ZodType<TOutput, TInput>,
): Resolver<TOutput> {
    const typed = schema as unknown as z.core.$ZodType<TOutput, FieldValues>
    return zodResolver(typed) as unknown as Resolver<TOutput>
}
