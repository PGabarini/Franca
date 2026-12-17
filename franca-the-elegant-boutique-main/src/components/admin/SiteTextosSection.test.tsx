/** Edición de los textos del sitio y cómo se ven en el inicio y en el login. */
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const toast = { success: vi.fn(), error: vi.fn() };
let base: Record<string, string>;
let errorLectura: { message: string } | null;
let errorGuardado: { message: string } | null;

vi.mock("sonner", () => ({ toast }));
vi.mock("@tanstack/react-router", () => ({ Link: ({ children }: { children: ReactNode }) => <a>{children}</a> }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: (tabla: string) => ({
      select: async () => {
        if (tabla !== "site_textos") return { data: [], error: null };
        if (errorLectura) return { data: null, error: errorLectura };
        return { data: Object.entries(base).map(([key, valor]) => ({ key, valor })), error: null };
      },
      upsert: async (filas: { key: string; valor: string }[]) => {
        if (errorGuardado) return { error: errorGuardado };
        filas.forEach((f) => (base[f.key] = f.valor));
        return { error: null };
      },
    }),
  },
}));

const { SiteTextosSection } = await import("./SiteTextosSection");
const { HeroTextos } = await import("@/components/HeroTextos");
const { AuthLayout } = await import("@/components/AuthLayout");
const { Footer } = await import("@/components/Footer");

const montar = (ui: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>,
  );
const boton = () => screen.getByRole("button", { name: "Guardar textos" });

beforeEach(() => {
  vi.clearAllMocks();
  errorLectura = null;
  errorGuardado = null;
  base = { hero_titulo: "Título actual", hero_subtitulo: "Subtítulo actual", auth_frase: "Frase actual" };
});

describe("panel", () => {
  it("muestra los textos actuales y guarda los cambios", async () => {
    montar(<SiteTextosSection />);
    expect(await screen.findByLabelText("Título del inicio")).toHaveValue("Título actual");
    expect(screen.getByLabelText("Subtítulo del inicio")).toHaveValue("Subtítulo actual");
    expect(screen.getByLabelText("Frase del login")).toHaveValue("Frase actual");
    expect(boton()).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Título del inicio"), { target: { value: "Título nuevo" } });
    fireEvent.change(screen.getByLabelText("Frase del login"), { target: { value: "Frase nueva" } });
    fireEvent.click(boton());

    await waitFor(() => expect(toast.success).toHaveBeenCalled());
    expect(base).toEqual({ hero_titulo: "Título nuevo", hero_subtitulo: "Subtítulo actual", auth_frase: "Frase nueva" });
    await waitFor(() => expect(boton()).toBeDisabled());
  });

  it("no deja guardar el título vacío", async () => {
    montar(<SiteTextosSection />);
    fireEvent.change(await screen.findByLabelText("Título del inicio"), { target: { value: " " } });
    fireEvent.click(boton());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("El título no puede quedar vacío"));
    expect(base.hero_titulo).toBe("Título actual");
  });

  it("si falla el guardado avisa y conserva lo escrito", async () => {
    errorGuardado = { message: "new row violates row-level security policy" };
    montar(<SiteTextosSection />);
    fireEvent.change(await screen.findByLabelText("Título del inicio"), { target: { value: "Otro" } });
    fireEvent.click(boton());
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/Sin permiso/)));
    expect(screen.getByLabelText("Título del inicio")).toHaveValue("Otro");
  });

  it("si no puede leer los textos no muestra el formulario", async () => {
    errorLectura = { message: "caída" };
    montar(<SiteTextosSection />);
    expect(await screen.findByText("No se pudieron cargar los textos.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Título del inicio")).not.toBeInTheDocument();
  });
});

describe("tienda", () => {
  it("inicio: muestra título y subtítulo, y omite el subtítulo vacío", () => {
    const { rerender, container } = render(<HeroTextos titulo="Hola" subtitulo="Chau" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Hola");
    expect(screen.getByText("Chau")).toBeInTheDocument();
    rerender(<HeroTextos titulo="Hola" subtitulo="" />);
    expect(container.querySelector("p")).toBeNull();
  });

  it("footer: usa la misma frase que el título del inicio", async () => {
    montar(<Footer />);
    expect(await screen.findByText(/^Título actual\. Piezas pensadas para durar/)).toBeInTheDocument();
  });

  it("login: muestra la frase cargada en el panel", async () => {
    montar(<AuthLayout title="Iniciar sesión">form</AuthLayout>);
    expect(await screen.findByText("Frase actual")).toBeInTheDocument();
  });

  it("login: si la base falla muestra la frase de siempre", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    errorLectura = { message: "caída" };
    montar(<AuthLayout title="Iniciar sesión">form</AuthLayout>);
    expect(await screen.findByText('"Vestir con calma. Comprar con intención."')).toBeInTheDocument();
    log.mockRestore();
  });
});
