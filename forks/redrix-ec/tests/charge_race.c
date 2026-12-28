/*
 * A USB-PD task forces the charging ceiling to the standby limit at the moment
 * the charge manager programs the charger with the new contract's limit. The
 * charger must end up at the standby limit, and at the contract's limit once
 * the ceiling is raised.
 */

#include "adc.h"
#include "battery.h"
#include "charge_manager.h"
#include "common.h"
#include "ec_commands.h"
#include "task.h"
#include "test_util.h"
#include "timer.h"
#include "usb_charge.h"
#include "usb_pd.h"
#include "util.h"

#define STANDBY_MA 500
#define TYPEC_MA 1500
#define CONTRACT_MA 3000

struct bc12_config bc12_ports[CONFIG_USB_PD_PORT_MAX_COUNT];

const int supplier_priority[] = {
	[CHARGE_SUPPLIER_TEST1] = 0, [CHARGE_SUPPLIER_TEST2] = 1,
	[CHARGE_SUPPLIER_TEST3] = 1, [CHARGE_SUPPLIER_TEST4] = 1,
	[CHARGE_SUPPLIER_TEST5] = 1, [CHARGE_SUPPLIER_TEST6] = 1,
	[CHARGE_SUPPLIER_TEST7] = 1, [CHARGE_SUPPLIER_TEST8] = 1,
	[CHARGE_SUPPLIER_TEST9] = 1, [CHARGE_SUPPLIER_TEST10] = 1,
};

/* Where the refresh is interrupted while it programs the charger. */
static enum { NOWHERE, BEFORE_WRITE, AFTER_WRITE } interrupt_at;
static int charger_ma;

static void maybe_interrupt(int here)
{
	if (interrupt_at != here)
		return;
	interrupt_at = NOWHERE;
	task_wake(TASK_ID_TEST_RUNNER);
	crec_msleep(1);
}

__override void board_set_charge_limit(int port, int supplier, int charge_ma,
				       int max_ma, int charge_mv)
{
	maybe_interrupt(BEFORE_WRITE);
	charger_ma = charge_ma;
	maybe_interrupt(AFTER_WRITE);
}

void pd_vbus_low(int port)
{
}

__override enum battery_present battery_is_present(void)
{
	return BP_YES;
}

__override uint8_t board_get_usb_pd_port_count(void)
{
	return CONFIG_USB_PD_PORT_MAX_COUNT;
}

int board_get_battery_soc(void)
{
	return 50;
}

int adc_read_channel(enum adc_channel ch)
{
	return 0;
}

int board_set_active_charge_port(int charge_port)
{
	return EC_SUCCESS;
}

void board_charge_manager_override_timeout(void)
{
}

void pd_set_new_power_request(int port)
{
}

enum pd_power_role pd_get_power_role(int port)
{
	return PD_ROLE_SINK;
}

void pd_request_power_swap(int port)
{
}

static void offer(int supplier, int port, int ma, int mv)
{
	struct charge_port_info charge = { .current = ma, .voltage = mv };

	charge_manager_update_charge(supplier, port, &charge);
}

static int contract(int interrupted_at, int typec_ma)
{
	/* Before the contract: a 5V Type-C source. */
	offer(CHARGE_SUPPLIER_TEST1, 0, 0, 0);
	offer(CHARGE_SUPPLIER_TEST2, 0, typec_ma, 5000);
	charge_manager_set_ceil(0, CEIL_REQUESTOR_PD, CHARGE_CEIL_NONE);
	crec_msleep(50);
	TEST_EQ(charger_ma, typec_ma, "%d");

	interrupt_at = interrupted_at;
	offer(CHARGE_SUPPLIER_TEST1, 0, CONTRACT_MA, 20000);
	if (interrupted_at != NOWHERE)
		task_wait_event(-1);
	charge_manager_force_ceil(0, STANDBY_MA);
	crec_msleep(50);
	TEST_EQ((int)interrupt_at, (int)NOWHERE, "%d");
	TEST_EQ(charger_ma, STANDBY_MA, "%d");

	/* The source is ready. */
	charge_manager_set_ceil(0, CEIL_REQUESTOR_PD, CONTRACT_MA);
	crec_msleep(50);
	TEST_EQ(charger_ma, CONTRACT_MA, "%d");
	return EC_SUCCESS;
}

static int test_no_race(void)
{
	return contract(NOWHERE, TYPEC_MA);
}

static int test_before_write(void)
{
	return contract(BEFORE_WRITE, CONTRACT_MA);
}

static int test_after_write(void)
{
	return contract(AFTER_WRITE, CONTRACT_MA);
}

static int test_after_write_from_lower_limit(void)
{
	return contract(AFTER_WRITE, TYPEC_MA);
}

void run_test(int argc, const char **argv)
{
	int port, supplier;

	test_reset();
	for (port = 0; port < CONFIG_USB_PD_PORT_MAX_COUNT; port++) {
		charge_manager_update_dualrole(port, CAP_DEDICATED);
		for (supplier = 0; supplier < CHARGE_SUPPLIER_COUNT; supplier++)
			offer(supplier, port, 0, 0);
	}

	/* Ceilings are ignored until then. */
	charge_manager_leave_safe_mode();

	RUN_TEST(test_no_race);
	RUN_TEST(test_before_write);
	RUN_TEST(test_after_write);
	RUN_TEST(test_after_write_from_lower_limit);
	test_print_result();
}
