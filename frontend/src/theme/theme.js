import { extendTheme } from "@chakra-ui/react";
import { MultiSelectTheme } from "chakra-multiselect";

const theme = extendTheme({
  colors: {
    gray: { 500: "#5F6B7A" }, // default grey text failed AA contrast
    brand: {
      50: "#F0EEFE",
      100: "#E1DDFD",
      200: "#C8C1FA",
      300: "#B2A8F7",
      400: "#A39AF5",
      500: "#111111",
      600: "#1D1A2B",
      700: "#0D0B16",
      800: "#0D0B16",
      900: "#07060D",
    },
    medical: {
      50: "#EAF9E7",
      100: "#D5F3CE",
      200: "#BBEBAD",
      300: "#A6E89B",
      400: "#82DC74",
      500: "#111111",
      600: "#262629",
      700: "#161616",
      800: "#0D0B16",
      900: "#07060D",
    },
    hxp: {
      rail: "#0D0B16",
      canvas: "#F1F1F1",
      surface: "#FFFFFF",
      primary: "#111111",
      green: "#A6E89B",
      lavender: "#A39AF5",
      cream: "#F3F4E3",
      ink: "#161616",
      muted: "#6B6B75",
      border: "#E5E5E5",
    },
  },
  fonts: {
    heading: '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
    body: '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
  },
  radii: {
    card: "24px",
    panel: "24px",
    control: "12px",
    pill: "999px",
  },
  components: {
    Button: {
      defaultProps: {
        colorScheme: "gray",
      },
      baseStyle: {
        borderRadius: "999px",
        fontWeight: "600",
        fontFamily: '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
      },
      variants: {
        solid: {
          bg: "#111111",
          color: "#FFFFFF",
          _hover: {
            bg: "#262629",
            _disabled: { bg: "#111111" },
          },
          transition: "background-color 0.16s ease",
        },
        outline: {
          bg: "#FFFFFF",
          borderColor: "#E5E5E5",
          color: "#161616",
          _hover: {
            bg: "#F7F7F9",
          },
          transition: "background-color 0.16s ease",
        },
        ghost: {
          color: "#161616",
          _hover: {
            bg: "#F7F7F9",
          },
        },
      },
    },
    Card: {
      baseStyle: {
        container: {
          borderRadius: "24px",
          border: "1px solid #EFEFEF",
          bg: "#FFFFFF",
          boxShadow: "0 2px 10px rgba(13, 11, 22, 0.035)",
          overflow: "hidden",
        },
      },
    },
    Input: {
      variants: {
        outline: {
          field: {
            bg: "#FFFFFF",
            borderColor: "#E5E5E5",
            borderRadius: "12px",
            color: "#161616",
            _hover: { borderColor: "#CFCFD6" },
            _focus: {
              borderColor: "#A39AF5",
              boxShadow: "0 0 0 3px rgba(163, 154, 245, 0.18)",
            },
          },
        },
        filled: {
          field: {
            bg: "#F7F7F9",
            border: "1px solid #E5E5E5",
            borderRadius: "12px",
            _hover: { bg: "#F3F3F6" },
            _focus: {
              bg: "#FFFFFF",
              borderColor: "#A39AF5",
              boxShadow: "0 0 0 3px rgba(163, 154, 245, 0.18)",
            },
          },
        },
      },
      defaultProps: {
        variant: "outline",
      },
    },
    Select: {
      variants: {
        outline: {
          field: {
            bg: "#FFFFFF",
            borderColor: "#E5E5E5",
            borderRadius: "12px",
            color: "#161616",
            _focus: {
              borderColor: "#A39AF5",
              boxShadow: "0 0 0 3px rgba(163, 154, 245, 0.18)",
            },
          },
        },
      },
    },
    Textarea: {
      variants: {
        outline: {
          bg: "#FFFFFF",
          borderColor: "#E5E5E5",
          borderRadius: "12px",
          color: "#161616",
          _focus: {
            borderColor: "#A39AF5",
            boxShadow: "0 0 0 3px rgba(163, 154, 245, 0.18)",
          },
        },
      },
    },
    MultiSelect: MultiSelectTheme,
  },
  styles: {
    global: {
      body: {
        bg: "#F1F1F1",
        color: "#161616",
        fontFamily: '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
      },
    },
  },
});

export default theme;
