import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "wouter";
import { api } from "@shared/routes";
import { checkWebsiteSchema, type WebsiteStatusResult } from "@shared/schema";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import {
  ArrowLeft,
  CheckCircle2,
  Globe2,
  Loader2,
  XCircle,
  Clock,
  ExternalLink,
} from "lucide-react";

function formatVerdict(result: WebsiteStatusResult) {
  if (result.isUp) {
    return {
      title: "It's up.",
      subtitle: "The site responded successfully.",
      tone: "up" as const,
    };
  }
  return {
    title: "It's down.",
    subtitle: result.error
      ? result.error
      : `The site responded with HTTP ${result.httpStatus}.`,
    tone: "down" as const,
  };
}

export default function Check() {
  const { toast } = useToast();

  const form = useForm({
    resolver: zodResolver(checkWebsiteSchema),
    defaultValues: { url: "" },
  });

  const checkMutation = useMutation({
    mutationFn: async (values: { url: string }) => {
      const res = await apiRequest("POST", api.website.check.path, values);
      return (await res.json()) as WebsiteStatusResult;
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Check failed",
        description: error.message || "Could not run the check.",
      });
    },
  });

  const result = checkMutation.data;
  const verdict = result ? formatVerdict(result) : null;

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 to-emerald-50 dark:from-zinc-950 dark:to-zinc-900 p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
            data-testid="link-home"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to hashtags
          </Link>
          <span className="text-xs text-muted-foreground hidden md:inline">
            Checks run from our server.
          </span>
        </div>

        <div className="text-center space-y-3">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-sky-500 to-emerald-500 text-white shadow-lg">
            <Globe2 className="h-8 w-8" />
          </div>
          <h1 className="text-4xl md:text-6xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-sky-600 to-emerald-600">
            Is It Down?
          </h1>
          <p className="text-muted-foreground text-lg">
            Enter any website to check if it's down for everyone or just you.
          </p>
        </div>

        <Card className="border-2 border-sky-100 dark:border-sky-900/20 shadow-xl">
          <CardContent className="pt-6">
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit((v) => checkMutation.mutate(v))}
                className="flex flex-col md:flex-row gap-4"
              >
                <FormField
                  control={form.control}
                  name="url"
                  render={({ field }) => (
                    <FormItem className="flex-1">
                      <FormControl>
                        <div className="relative">
                          <Globe2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="example.com or https://example.com"
                            className="pl-10 h-12 text-lg rounded-xl focus-visible:ring-sky-500"
                            autoComplete="url"
                            spellCheck={false}
                            data-testid="input-url"
                            {...field}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="submit"
                  size="lg"
                  className="h-12 px-8 rounded-xl bg-gradient-to-r from-sky-600 to-emerald-600 hover:from-sky-700 hover:to-emerald-700 text-white font-semibold transition-all hover:scale-105 active:scale-95"
                  disabled={checkMutation.isPending}
                  data-testid="button-check"
                >
                  {checkMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : null}
                  Check
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>

        {checkMutation.isPending && (
          <Card className="border-sky-100 dark:border-sky-900/20">
            <CardContent className="py-10 flex flex-col items-center gap-3 text-muted-foreground">
              <Loader2 className="h-6 w-6 animate-spin" />
              <span>Reaching out to the site…</span>
            </CardContent>
          </Card>
        )}

        {result && verdict && (
          <Card
            className={
              verdict.tone === "up"
                ? "border-emerald-200 bg-emerald-50/60 dark:bg-emerald-950/20 dark:border-emerald-900/30"
                : "border-rose-200 bg-rose-50/60 dark:bg-rose-950/20 dark:border-rose-900/30"
            }
            data-testid="card-result"
          >
            <CardContent className="py-8 space-y-6">
              <div className="flex items-start gap-4">
                {verdict.tone === "up" ? (
                  <CheckCircle2 className="h-10 w-10 text-emerald-600 shrink-0" />
                ) : (
                  <XCircle className="h-10 w-10 text-rose-600 shrink-0" />
                )}
                <div className="space-y-1">
                  <h2
                    className={
                      verdict.tone === "up"
                        ? "text-3xl font-bold text-emerald-700 dark:text-emerald-300"
                        : "text-3xl font-bold text-rose-700 dark:text-rose-300"
                    }
                    data-testid="text-verdict"
                  >
                    {verdict.title}
                  </h2>
                  <p className="text-muted-foreground">{verdict.subtitle}</p>
                </div>
              </div>

              <dl className="grid sm:grid-cols-2 gap-4 text-sm">
                <div className="space-y-1">
                  <dt className="text-muted-foreground">URL checked</dt>
                  <dd className="font-mono break-all flex items-center gap-1">
                    <a
                      href={result.finalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline inline-flex items-center gap-1"
                      data-testid="link-final-url"
                    >
                      {result.finalUrl}
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-muted-foreground">HTTP status</dt>
                  <dd className="font-mono" data-testid="text-http-status">
                    {result.httpStatus !== null
                      ? `${result.httpStatus}${result.statusText ? ` ${result.statusText}` : ""}`
                      : "—"}
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-muted-foreground">Response time</dt>
                  <dd className="font-mono inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    {result.responseTimeMs} ms
                  </dd>
                </div>
                <div className="space-y-1">
                  <dt className="text-muted-foreground">Checked at</dt>
                  <dd className="font-mono">
                    {new Date(result.checkedAt).toLocaleString()}
                  </dd>
                </div>
              </dl>

              {!result.isUp && (
                <p className="text-sm text-muted-foreground">
                  If the site loads for you in another browser, the issue may be on your
                  network. Otherwise it's likely down for everyone.
                </p>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
