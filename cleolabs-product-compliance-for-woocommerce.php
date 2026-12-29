<?php
/**
 * Plugin Name:       Cleolabs Product Compliance for WooCommerce
 * Description:       Find the product rules that apply to a WooCommerce product in a target country, with the official source for each one.
 * Version:           1.0.0
 * Requires at least: 6.5
 * Requires PHP:      7.4
 * Requires Plugins:  woocommerce
 * Author:            Cleo Labs
 * Author URI:        https://www.cleolabs.co/
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       cleolabs-product-compliance-for-woocommerce
 *
 * @package Cleolabs_Product_Compliance
 */

defined( 'ABSPATH' ) || exit;

define( 'CLEOLABS_PC_VERSION', '1.0.0' );
define( 'CLEOLABS_PC_FILE', __FILE__ );
define( 'CLEOLABS_PC_CAPABILITY', 'manage_woocommerce' );

require_once __DIR__ . '/includes/class-cleolabs-pc-client.php';
require_once __DIR__ . '/includes/class-cleolabs-pc-product.php';
require_once __DIR__ . '/includes/class-cleolabs-pc-rest.php';
require_once __DIR__ . '/includes/class-cleolabs-pc-admin.php';

add_action(
	'before_woocommerce_init',
	static function () {
		if ( class_exists( \Automattic\WooCommerce\Utilities\FeaturesUtil::class ) ) {
			\Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility( 'custom_order_tables', CLEOLABS_PC_FILE, true );
		}
	}
);

add_action(
	'plugins_loaded',
	static function () {
		if ( ! class_exists( 'WooCommerce' ) ) {
			return;
		}
		( new Cleolabs_PC_Rest( new Cleolabs_PC_Client() ) )->register();
		( new Cleolabs_PC_Admin() )->register();
	}
);
