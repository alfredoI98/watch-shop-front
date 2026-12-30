import { Box, Button, IconButton, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from "@mui/material";
import { initMercadoPago, Wallet } from '@mercadopago/sdk-react';
import AddIcon from "@mui/icons-material/Add";
import RemoveIcon from "@mui/icons-material/Remove";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Navbar } from "../../components/Navbar/Navbar";
import { SpinnerLoading } from "../../components/SpinnerLoading/SpinnerLoading";
import { Footer } from "../../components/Footer/Footer";
import { useHook } from "./useHook";
import rolexSubmarinerBlue from "../../assets/submariner_blue.avif";
import { useCartStore } from "../../store/useCartStore";
import { getUser } from "../../services/auth";
import { useNavigate, useSearchParams } from 'react-router-dom';

const formatPrice = (price: number) => `$${price.toLocaleString("es-MX")}`;

// Inicialización de Mercado Pago con la Public Key
initMercadoPago('APP_USR-0e073503-6030-48c3-a8d0-d67970c32e59');

export const ShoppingCart = () => {
  const {
    isLoading,
    watches,
    idsProductsInCart,
    createOrderPayment,
    confirmApprovedPayment,
  } = useHook();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const changeQuantity = useCartStore((state) => state.changeQuantity);
  const clearCartLocally = useCartStore((state) => state.clearCartLocally);
  const paymentId = searchParams.get('payment_id');
  const paymentStatus = searchParams.get('status');
  const [preferenceId, setPreferenceId] = useState<string | null>(null);
  const [isCreatingPreference, setIsCreatingPreference] = useState(false);
  const [isConfirmingPayment, setIsConfirmingPayment] = useState(
    () => paymentStatus === 'approved' && Boolean(paymentId),
  );

  useEffect(() => {
    if (paymentStatus !== 'approved' || !paymentId) return;

    let isActive = true;
    const confirmPayment = async () => {
      try {
        const result = await confirmApprovedPayment(paymentId);
        if (!isActive) return;

        if (!result.approved) {
          toast.error('El pago todavía no aparece como aprobado.');
          return;
        }

        clearCartLocally();
        setPreferenceId(null);
        toast.success('Pago aprobado. Se vació tu carrito de compras.');

        const nextSearchParams = new URLSearchParams(searchParams);
        ['payment_id', 'status', 'preference_id', 'merchant_order_id'].forEach((key) => {
          nextSearchParams.delete(key);
        });
        setSearchParams(nextSearchParams, { replace: true });
      } catch (error) {
        if (isActive) {
          toast.error(
            error instanceof Error
              ? error.message
              : 'No se pudo confirmar el pago. Intenta nuevamente.',
          );
        }
      } finally {
        if (isActive) setIsConfirmingPayment(false);
      }
    };

    void confirmPayment();
    return () => {
      isActive = false;
    };
  }, [
    clearCartLocally,
    confirmApprovedPayment,
    paymentId,
    paymentStatus,
    searchParams,
    setSearchParams,
  ]);

  if (isLoading || isConfirmingPayment) {
    return <SpinnerLoading />;
  }

  const cartRows = idsProductsInCart.flatMap((cartItem) => {
    const watch = watches.find((item) => item._id === cartItem.productId);
    if (!watch) return [];

    const price = Number(cartItem.price ?? watch.price);
    const quantity = cartItem.quantity;
    return {
      watch,
      price,
      quantity,
      total: price * quantity,
    };
  });
  const totalToPay = cartRows.reduce((total, row) => total + row.total, 0);

  const handleCreatePreference = async () => {
    setIsCreatingPreference(true);
    setPreferenceId(null);

    try {
      const id = await createOrderPayment(
        cartRows.map(({ watch, price, quantity }) => ({
          title: watch.name,
          unit_price: price,
          quantity,
        })),
      );
      setPreferenceId(id);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "No se pudo iniciar el pago. Intenta nuevamente.");
    } finally {
      setIsCreatingPreference(false);
    }
  };

  return (
    <>
      <Navbar />
      <Box component="main" sx={{ maxWidth: 1200, mx: "auto", px: { xs: 2, sm: 3 }, py: 5, minHeight: "60vh" }}>
        <Typography component="h1" variant="h4" sx={{ mb: 3, fontWeight: 700 }}>
          Carrito de compras
        </Typography>

        {cartRows.length === 0 ? (
          <Paper sx={{ p: 4, textAlign: "center" }}>
            <Typography variant="h6">Tu carrito está vacío</Typography>
            <Typography color="text.secondary" sx={{ mt: 1 }}>
              Agrega un reloj para verlo aquí.
            </Typography>
            <Button variant="contained" onClick={() => navigate('/')} sx={{ mt: 3 }}>
              Explorar relojes
            </Button>
          </Paper>
        ) : (
          <>
            <TableContainer component={Paper}>
              <Table aria-label="Productos en el carrito">
                <TableHead>
                  <TableRow>
                    <TableCell>Producto</TableCell>
                    <TableCell align="right">Precio</TableCell>
                    <TableCell align="center">Cantidad</TableCell>
                    <TableCell align="right">Total</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {cartRows.map(({ watch, price, quantity, total }) => (
                    <TableRow key={watch._id}>
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 2, minWidth: 180 }}>
                          <Box
                            component="img"
                            src={watch.imagePath || rolexSubmarinerBlue}
                            alt={watch.name}
                            sx={{ width: 80, height: 80, objectFit: "contain", flexShrink: 0 }}
                          />
                          <Typography sx={{ fontWeight: 600 }}>{watch.name}</Typography>
                        </Box>
                      </TableCell>
                      <TableCell align="right">{formatPrice(price)}</TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: "inline-flex", alignItems: "center", gap: 1 }}>
                          <IconButton
                            aria-label={`Restar una unidad de ${watch.name}`}
                            size="small"
                            onClick={() => {
                              setPreferenceId(null);
                              void changeQuantity(watch._id, -1, getUser()?._id ?? "");
                            }}
                          >
                            <RemoveIcon fontSize="small" />
                          </IconButton>
                          <Typography component="span" sx={{ minWidth: 2, textAlign: "center" }}>
                            {quantity}
                          </Typography>
                          <IconButton
                            aria-label={`Agregar una unidad de ${watch.name}`}
                            size="small"
                            onClick={() => {
                              setPreferenceId(null);
                              void changeQuantity(watch._id, 1, getUser()?._id ?? "");
                            }}
                          >
                            <AddIcon fontSize="small" />
                          </IconButton>
                        </Box>
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600 }}>
                        {formatPrice(total)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>

            <Paper
              elevation={0}
              sx={{
                mt: 3,
                p: 3,
                display: "flex",
                justifyContent: "space-between",
                alignItems: { xs: "stretch", sm: "center" },
                flexDirection: { xs: "column", sm: "row" },
                gap: 2,
              }}
            >
              <Box>
                <Typography color="text.secondary">Total a pagar</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700 }}>
                  {formatPrice(totalToPay)}
                </Typography>
              </Box>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                {preferenceId ? (
                  <div style={{ width: '300px' }}>
                    <Wallet initialization={{ preferenceId }} />
                  </div>
                ) : (
                  <>
                    <p>Haz clic en el botón para generar tu pago.</p>
                    <Button
                      variant="contained"
                      size="large"
                      onClick={handleCreatePreference}
                      disabled={isCreatingPreference || cartRows.length === 0}
                      sx={{ px: 4, py: 1.5 }}
                    >
                      {isCreatingPreference ? "Generando pago..." : "Proceder a pagar"}
                    </Button>
                  </>
                )}
              </div>
            </Paper>
          </>
        )}
      </Box>
      <Footer />
    </>
  );
};
