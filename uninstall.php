<?php
/**
 * Removes the plugin's data from the site.
 *
 * @package Cleolabs_Product_Compliance
 */

defined( 'WP_UNINSTALL_PLUGIN' ) || exit;

delete_option( 'cleolabs_pc_site_token' );
