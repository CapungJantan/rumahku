import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      className="toaster group"
      // Muncul di bawah header dan digeser hanya ke samping, supaya tidak menyentuh status bar.
      swipeDirections={["left", "right"]}
      offset={{ top: "calc(4rem + env(safe-area-inset-top, 0px) + 12px)" }}
      mobileOffset={{ top: "calc(4rem + env(safe-area-inset-top, 0px) + 12px)" }}
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton: "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton: "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
        },
      }}
      {...props}
    />
  );
};

export { Toaster };
