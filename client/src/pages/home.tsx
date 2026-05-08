import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { api, buildUrl } from "@shared/routes";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { generateHashtagsSchema, type HashtagResult, type SearchHistory } from "@shared/schema";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Loader2, Search, Copy, Check, Hash, History, Globe2 } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";

export default function Home() {
  const { toast } = useToast();
  const [copied, setCopied] = useState<string | null>(null);

  const form = useForm({
    resolver: zodResolver(generateHashtagsSchema),
    defaultValues: {
      keyword: "",
    },
  });

  const generateMutation = useMutation({
    mutationFn: async (values: { keyword: string }) => {
      const res = await apiRequest("POST", api.hashtags.generate.path, values);
      return res.json() as Promise<HashtagResult>;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.hashtags.history.path] });
      toast({
        title: "Hashtags generated!",
        description: "Your new hashtags are ready below.",
      });
    },
    onError: (error: Error) => {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to generate hashtags.",
      });
    },
  });

  const { data: history } = useQuery<SearchHistory[]>({
    queryKey: [api.hashtags.history.path],
  });

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied(null), 2000);
    toast({
      description: "Copied to clipboard!",
    });
  };

  const results = generateMutation.data;

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 to-pink-50 dark:from-zinc-950 dark:to-zinc-900 p-4 md:p-8">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex justify-end">
          <Link
            href="/check"
            className="inline-flex items-center gap-2 text-sm font-medium px-3 py-2 rounded-lg border border-sky-200 bg-white/60 backdrop-blur hover:bg-white text-sky-700 dark:border-sky-900/40 dark:bg-zinc-900/60 dark:text-sky-300 transition-colors"
            data-testid="link-check"
          >
            <Globe2 className="h-4 w-4" />
            Is It Down?
          </Link>
        </div>
        <div className="text-center space-y-4">
          <h1 className="text-4xl md:text-6xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-purple-600 to-pink-600">
            Instagram Hashtag Generator
          </h1>
          <p className="text-muted-foreground text-lg">
            Boost your reach with AI-optimized hashtags
          </p>
        </div>

        <Card className="border-2 border-purple-100 dark:border-purple-900/20 shadow-xl">
          <CardContent className="pt-6">
            <Form {...form}>
              <form
                onSubmit={form.handleSubmit((v) => generateMutation.mutate(v))}
                className="flex flex-col md:flex-row gap-4"
              >
                <FormField
                  control={form.control}
                  name="keyword"
                  render={({ field }) => (
                    <FormItem className="flex-1">
                      <FormControl>
                        <div className="relative">
                          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            placeholder="Enter a keyword (e.g. travel, fitness, food)"
                            className="pl-10 h-12 text-lg rounded-xl focus-visible:ring-purple-500"
                            data-testid="input-keyword"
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
                  className="h-12 px-8 rounded-xl bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white font-semibold transition-all hover:scale-105 active:scale-95"
                  disabled={generateMutation.isPending}
                  data-testid="button-generate"
                >
                  {generateMutation.isPending ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Hash className="mr-2 h-4 w-4" />
                  )}
                  Generate
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>

        {results && (
          <div className="grid gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <Card className="border-purple-100 dark:border-purple-900/20">
              <CardHeader className="flex flex-row items-center justify-between">
                <CardTitle className="text-xl flex items-center gap-2">
                  <Hash className="h-5 w-5 text-purple-600" />
                  All Hashtags
                </CardTitle>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copyToClipboard(results.allTags.join(" "), "all")}
                  data-testid="button-copy-all"
                >
                  {copied === "all" ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copied === "all" ? "Copied" : "Copy All"}
                </Button>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {results.allTags.map((tag, i) => (
                    <Badge
                      key={i}
                      variant="secondary"
                      className="bg-purple-50 text-purple-700 dark:bg-purple-900/20 dark:text-purple-300 hover:bg-purple-100 transition-colors"
                      data-testid={`badge-tag-${i}`}
                    >
                      {tag.startsWith("#") ? tag : `#${tag}`}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>

            <div className="grid md:grid-cols-2 gap-6">
              {results.categories.map((cat, i) => (
                <Card key={i} className="border-pink-100 dark:border-pink-900/20">
                  <CardHeader className="flex flex-row items-center justify-between">
                    <CardTitle className="text-lg">{cat.name}</CardTitle>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => copyToClipboard(cat.tags.join(" "), `cat-${i}`)}
                      data-testid={`button-copy-cat-${i}`}
                    >
                      {copied === `cat-${i}` ? (
                        <Check className="h-4 w-4 text-green-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </Button>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {cat.tags.map((tag, j) => (
                        <Badge key={j} variant="outline" className="text-xs">
                          {tag.startsWith("#") ? tag : `#${tag}`}
                        </Badge>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}

        {history && history.length > 0 && (
          <div className="pt-8 border-t">
            <h2 className="text-2xl font-bold flex items-center gap-2 mb-6">
              <History className="h-6 w-6 text-muted-foreground" />
              Recent Searches
            </h2>
            <div className="grid gap-4">
              {history.slice(0, 5).map((item) => (
                <Card
                  key={item.id}
                  className="hover:border-purple-200 transition-colors cursor-pointer group"
                  onClick={() => {
                    form.setValue("keyword", item.keyword);
                    generateMutation.mutate({ keyword: item.keyword });
                  }}
                  data-testid={`card-history-${item.id}`}
                >
                  <CardContent className="p-4 flex items-center justify-between">
                    <span className="font-medium">#{item.keyword}</span>
                    <Search className="h-4 w-4 text-muted-foreground group-hover:text-purple-600 transition-colors" />
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
