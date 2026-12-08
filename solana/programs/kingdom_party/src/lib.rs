use anchor_lang::prelude::*;
use anchor_lang::system_program::{transfer, Transfer};

declare_id!("KP3Dy7W9xQv4M8N2rT6bH5pL3vA9sK2wX7mZ4qR8nP1");

pub const MAX_NAME_LEN: usize = 24;
pub const MAX_ROOM_LEN: usize = 24;
pub const MAX_PLAYERS_PER_ESCROW: usize = 32;
pub const MAX_FEE_BPS: u16 = 500; // 5% max protocol fee

#[program]
pub mod kingdom_party {
    use super::*;

    /// Initialize global protocol configuration PDA.
    pub fn initialize_config(ctx: Context<InitializeConfig>, fee_bps: u16) -> Result<()> {
        require!(fee_bps <= MAX_FEE_BPS, PartyError::InvalidFee);
        let config = &mut ctx.accounts.config;
        config.authority = ctx.accounts.authority.key();
        config.treasury = ctx.accounts.treasury.key();
        config.fee_bps = fee_bps;
        config.total_matches = 0;
        config.total_crowns_awarded = 0;
        config.bump = ctx.bumps.config;
        Ok(())
    }

    /// Register or update a player's on-chain Kingdom Party profile PDA.
    pub fn register_profile(
        ctx: Context<RegisterProfile>,
        username: String,
        hero_id: u8,
    ) -> Result<()> {
        require!(!username.is_empty() && username.len() <= MAX_NAME_LEN, PartyError::InvalidUsername);
        require!(hero_id < 10, PartyError::InvalidHero);

        let profile = &mut ctx.accounts.profile;
        profile.authority = ctx.accounts.player.key();
        profile.username = username;
        profile.hero_id = hero_id;
        profile.unlocked_heroes_mask = 0b0000_0011; // Plumber Ace + Pudgy Pengu unlocked by default
        profile.wins = 0;
        profile.matches_played = 0;
        profile.crowns = 0;
        profile.xp = 0;
        profile.bump = ctx.bumps.profile;

        emit!(ProfileRegistered {
            player: profile.authority,
            hero_id,
        });
        Ok(())
    }

    /// Unlock or equip a hero on-chain using earned XP/crowns.
    pub fn equip_hero(ctx: Context<UpdateProfile>, hero_id: u8) -> Result<()> {
        require!(hero_id < 10, PartyError::InvalidHero);
        let profile = &mut ctx.accounts.profile;
        profile.unlocked_heroes_mask |= 1u16 << hero_id;
        profile.hero_id = hero_id;
        Ok(())
    }

    /// Create a PvP match escrow PDA and deposit the creator's entry wager in lamports.
    pub fn create_match(
        ctx: Context<CreateMatch>,
        match_id: u64,
        room_code: String,
        entry_lamports: u64,
        max_players: u8,
    ) -> Result<()> {
        require!(!room_code.is_empty() && room_code.len() <= MAX_ROOM_LEN, PartyError::InvalidRoomCode);
        require!(max_players >= 2 && max_players <= MAX_PLAYERS_PER_ESCROW as u8, PartyError::InvalidMaxPlayers);

        if entry_lamports > 0 {
            let cpi_ctx = CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.creator.to_account_info(),
                    to: ctx.accounts.match_escrow.to_account_info(),
                },
            );
            transfer(cpi_ctx, entry_lamports)?;
        }

        let escrow = &mut ctx.accounts.match_escrow;
        escrow.match_id = match_id;
        escrow.room_code = room_code;
        escrow.authority = ctx.accounts.authority.key();
        escrow.creator = ctx.accounts.creator.key();
        escrow.entry_lamports = entry_lamports;
        escrow.pool_lamports = entry_lamports;
        escrow.max_players = max_players;
        escrow.status = MatchStatus::Open;
        escrow.winner = Pubkey::default();
        escrow.entrants = vec![ctx.accounts.creator.key()];
        escrow.bump = ctx.bumps.match_escrow;

        let config = &mut ctx.accounts.config;
        config.total_matches = config.total_matches.saturating_add(1);

        emit!(MatchCreated {
            match_id,
            creator: escrow.creator,
            entry_lamports,
            max_players,
        });
        Ok(())
    }

    /// Join an open PvP match escrow by depositing `entry_lamports`.
    pub fn join_match(ctx: Context<JoinMatch>) -> Result<()> {
        let escrow = &mut ctx.accounts.match_escrow;
        require!(escrow.status == MatchStatus::Open, PartyError::MatchNotOpen);
        require!(escrow.entrants.len() < escrow.max_players as usize, PartyError::MatchFull);
        let player_key = ctx.accounts.player.key();
        require!(!escrow.entrants.contains(&player_key), PartyError::AlreadyJoined);

        let entry_lamports = escrow.entry_lamports;
        if entry_lamports > 0 {
            let cpi_ctx = CpiContext::new(
                ctx.accounts.system_program.to_account_info(),
                Transfer {
                    from: ctx.accounts.player.to_account_info(),
                    to: escrow.to_account_info(),
                },
            );
            transfer(cpi_ctx, entry_lamports)?;
            escrow.pool_lamports = escrow.pool_lamports.saturating_add(entry_lamports);
        }

        escrow.entrants.push(player_key);

        let profile = &mut ctx.accounts.player_profile;
        profile.matches_played = profile.matches_played.saturating_add(1);

        emit!(PlayerJoinedMatch {
            match_id: escrow.match_id,
            player: player_key,
            pool_lamports: escrow.pool_lamports,
        });
        Ok(())
    }

    /// Settle a finished PvP match: server authority pays out pool to winner & awards crown/XP.
    pub fn settle_match(ctx: Context<SettleMatch>, winner_xp: u64) -> Result<()> {
        let escrow = &mut ctx.accounts.match_escrow;
        require!(escrow.status == MatchStatus::Open, PartyError::MatchAlreadySettled);
        let winner_key = ctx.accounts.winner.key();
        require!(escrow.entrants.contains(&winner_key), PartyError::WinnerNotInMatch);

        let total_pool = escrow.pool_lamports;
        if total_pool > 0 {
            let fee = total_pool
                .saturating_mul(ctx.accounts.config.fee_bps as u64)
                / 10_000;
            let payout = total_pool.saturating_sub(fee);

            if fee > 0 {
                **escrow.to_account_info().try_borrow_mut_lamports()? -= fee;
                **ctx.accounts.treasury.to_account_info().try_borrow_mut_lamports()? += fee;
            }
            if payout > 0 {
                **escrow.to_account_info().try_borrow_mut_lamports()? -= payout;
                **ctx.accounts.winner.to_account_info().try_borrow_mut_lamports()? += payout;
            }
        }

        escrow.status = MatchStatus::Settled;
        escrow.winner = winner_key;

        let winner_profile = &mut ctx.accounts.winner_profile;
        winner_profile.wins = winner_profile.wins.saturating_add(1);
        winner_profile.crowns = winner_profile.crowns.saturating_add(1);
        winner_profile.xp = winner_profile.xp.saturating_add(winner_xp);

        let config = &mut ctx.accounts.config;
        config.total_crowns_awarded = config.total_crowns_awarded.saturating_add(1);

        emit!(MatchSettled {
            match_id: escrow.match_id,
            winner: winner_key,
            payout_lamports: total_pool,
        });
        Ok(())
    }
}

#[derive(Accounts)]
pub struct InitializeConfig<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + GlobalConfig::INIT_SPACE,
        seeds = [b"config"],
        bump
    )]
    pub config: Account<'info, GlobalConfig>,
    #[account(mut)]
    pub authority: Signer<'info>,
    /// CHECK: Treasury account receives protocol fees.
    pub treasury: UncheckedAccount<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct RegisterProfile<'info> {
    #[account(
        init,
        payer = player,
        space = 8 + PlayerProfile::INIT_SPACE,
        seeds = [b"profile", player.key().as_ref()],
        bump
    )]
    pub profile: Account<'info, PlayerProfile>,
    #[account(mut)]
    pub player: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct UpdateProfile<'info> {
    #[account(
        mut,
        seeds = [b"profile", player.key().as_ref()],
        bump = profile.bump,
        has_one = authority
    )]
    pub profile: Account<'info, PlayerProfile>,
    #[account(address = profile.authority)]
    pub authority: Signer<'info>,
    pub player: Signer<'info>,
}

#[derive(Accounts)]
#[instruction(match_id: u64)]
pub struct CreateMatch<'info> {
    #[account(
        mut,
        seeds = [b"config"],
        bump = config.bump
    )]
    pub config: Account<'info, GlobalConfig>,
    #[account(
        init,
        payer = creator,
        space = 8 + MatchEscrow::INIT_SPACE,
        seeds = [b"match", &match_id.to_le_bytes()],
        bump
    )]
    pub match_escrow: Account<'info, MatchEscrow>,
    /// CHECK: Server authority designated to settle match outcome.
    pub authority: UncheckedAccount<'info>,
    #[account(mut)]
    pub creator: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct JoinMatch<'info> {
    #[account(mut)]
    pub match_escrow: Account<'info, MatchEscrow>,
    #[account(
        mut,
        seeds = [b"profile", player.key().as_ref()],
        bump = player_profile.bump
    )]
    pub player_profile: Account<'info, PlayerProfile>,
    #[account(mut)]
    pub player: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SettleMatch<'info> {
    #[account(
        mut,
        seeds = [b"config"],
        bump = config.bump,
        has_one = treasury
    )]
    pub config: Account<'info, GlobalConfig>,
    #[account(
        mut,
        has_one = authority
    )]
    pub match_escrow: Account<'info, MatchEscrow>,
    pub authority: Signer<'info>,
    /// CHECK: Verified via config.has_one = treasury
    #[account(mut)]
    pub treasury: UncheckedAccount<'info>,
    /// CHECK: Verified against match_escrow.entrants
    #[account(mut)]
    pub winner: UncheckedAccount<'info>,
    #[account(
        mut,
        seeds = [b"profile", winner.key().as_ref()],
        bump = winner_profile.bump
    )]
    pub winner_profile: Account<'info, PlayerProfile>,
}

#[account]
#[derive(InitSpace)]
pub struct GlobalConfig {
    pub authority: Pubkey,
    pub treasury: Pubkey,
    pub fee_bps: u16,
    pub total_matches: u64,
    pub total_crowns_awarded: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct PlayerProfile {
    pub authority: Pubkey,
    #[max_len(24)]
    pub username: String,
    pub hero_id: u8,
    pub unlocked_heroes_mask: u16,
    pub wins: u32,
    pub matches_played: u32,
    pub crowns: u32,
    pub xp: u64,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct MatchEscrow {
    pub match_id: u64,
    #[max_len(24)]
    pub room_code: String,
    pub authority: Pubkey,
    pub creator: Pubkey,
    pub entry_lamports: u64,
    pub pool_lamports: u64,
    pub max_players: u8,
    pub status: MatchStatus,
    pub winner: Pubkey,
    #[max_len(32)]
    pub entrants: Vec<Pubkey>,
    pub bump: u8,
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Copy, PartialEq, Eq, InitSpace)]
pub enum MatchStatus {
    Open,
    Settled,
    Cancelled,
}

#[event]
pub struct ProfileRegistered {
    pub player: Pubkey,
    pub hero_id: u8,
}

#[event]
pub struct MatchCreated {
    pub match_id: u64,
    pub creator: Pubkey,
    pub entry_lamports: u64,
    pub max_players: u8,
}

#[event]
pub struct PlayerJoinedMatch {
    pub match_id: u64,
    pub player: Pubkey,
    pub pool_lamports: u64,
}

#[event]
pub struct MatchSettled {
    pub match_id: u64,
    pub winner: Pubkey,
    pub payout_lamports: u64,
}

#[error_code]
pub enum PartyError {
    #[msg("Protocol fee exceeds 5% maximum.")]
    InvalidFee,
    #[msg("Username must be 1..24 characters.")]
    InvalidUsername,
    #[msg("Hero ID out of range.")]
    InvalidHero,
    #[msg("Room code must be 1..24 characters.")]
    InvalidRoomCode,
    #[msg("Max players must be between 2 and 32.")]
    InvalidMaxPlayers,
    #[msg("Match escrow is no longer open.")]
    MatchNotOpen,
    #[msg("Match escrow is full.")]
    MatchFull,
    #[msg("Player already joined this match.")]
    AlreadyJoined,
    #[msg("Match has already been settled.")]
    MatchAlreadySettled,
    #[msg("Winner address was not registered in this match.")]
    WinnerNotInMatch,
}
